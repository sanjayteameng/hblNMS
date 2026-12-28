import React, { useState, useEffect } from 'react';
import nodeIcon from '../assets/nodelogo.png';

// MiniRackSkeleton Component (Static SVG Skeleton)
const MiniRackSkeleton = () => {
  return (
    <svg width="50" height="15" viewBox="0 0 50 15">
      {/* Rack Frame */}
      <rect
        x="0"
        y="0"
        width="50"
        height="14"
        fill="lightgray"
                  // fill="#f8f8f8"

        stroke="#000"
        strokeWidth="0.1"
        rx="1"
      />
      
      {/* Power Supply Panels (3 in a vertical column) */}
      <rect
        x="1"
        y="1"
        width="6"
        height="3.5"
        fill="#ffffff"
        stroke="#000"
        strokeWidth="0.2"
        rx="0.5"
      />
      <rect
        x="1"
        y="5"
        width="6"
        height="3.5"
        fill="#ffffff"
        stroke="#000"
        strokeWidth="0.2"
        rx="0.5"
      />
      <rect
        x="1"
        y="9"
        width="6"
        height="3.5"
        fill="#ffffff"
        stroke="#000"
        strokeWidth="0.2"
        rx="0.5"
      />
      
      {/* Slots (10 in 2 columns x 5 rows) */}
      {/* Column 1 (x=9) */}
      <rect
        x="9"
        y="1"
        width="19"
        height="2"
        fill="#ffffff"
        stroke="#000"
        strokeWidth="0.2"
        rx="0.5"
      />
      <rect
        x="9"
        y="3.5"
        width="19"
        height="2"
        fill="#ffffff"
        stroke="#000"
        strokeWidth="0.2"
        rx="0.5"
      />
      <rect
        x="9"
        y="6"
        width="19"
        height="2"
        fill="#ffffff"
        stroke="#000"
        strokeWidth="0.2"
        rx="0.5"
      />
      <rect
        x="9"
        y="8.5"
        width="19"
        height="2"
        fill="#ffffff"
        stroke="#000"
        strokeWidth="0.2"
        rx="0.5"
      />
      <rect
        x="9"
        y="11"
        width="19"
        height="2"
        fill="#ffffff"
        stroke="#000"
        strokeWidth="0.2"
        rx="0.5"
      />
      {/* Column 2 (x=30) */}
      <rect
        x="30"
        y="1"
        width="19"
        height="2"
        fill="#ffffff"
        stroke="#000"
        strokeWidth="0.2"
        rx="0.5"
      />
      <rect
        x="30"
        y="3.5"
        width="19"
        height="2"
        fill="#ffffff"
        stroke="#000"
        strokeWidth="0.2"
        rx="0.5"
      />
      <rect
        x="30"
        y="6"
        width="19"
        height="2"
        fill="#ffffff"
        stroke="#000"
        strokeWidth="0.2"
        rx="0.5"
      />
      <rect
        x="30"
        y="8.5"
        width="19"
        height="2"
        fill="#ffffff"
        stroke="#000"
        strokeWidth="0.2"
        rx="0.5"
      />
      <rect
        x="30"
        y="11"
        width="19"
        height="2"
        fill="#ffffff"
        stroke="#000"
        strokeWidth="0.2"
        rx="0.5"
      />
    </svg>
  );
};

// FnmuxFieldUnitServer Component
const FnmuxFieldUnitServer = ({ data }) => {
  const [nodeName, setNodeName] = useState(data?.stationName || data?.name || 'FNMUX FIELD UNIT');

  useEffect(() => {
    setNodeName(data?.name);
  }, [data]);

  let statusColor = 'black';
  if (data.pingStatus === 'Alive') {
    statusColor = 'green';
  } else if (
    data.pingStatus === 'Timeout' ||
    data.pingStatus === 'Error' ||
    data.pingStatus === 'Unreachable'
  ) {
    statusColor = 'red';
  }

  const serverType = data?.server_type === 1 ? 'primary server' : data?.server_type === 2 ? 'standby server' : 'unknown';
  const standbyType = data?.server_type === 1 ? 'standby server' : data?.server_type === 2 ? 'primary server' : 'unknown';

  const nodeStyle = {
    borderRadius: '10px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    border: data.isHighlighted ? '2px solid blue' : 'none',
    boxShadow: data.isHighlighted ? '0 0 10px blue' : '0 2px 5px rgba(0,0,0,0.1)',
    backgroundColor: '#f0fff0',
  };

  return (
    <div className="image-node" style={nodeStyle}>
      <svg
        viewBox="5 20 150 30"
        width="160"
        height="65"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Clip path for text
        <defs>
          <clipPath id="textClip">
            <rect x="5" y="4" width="90" height="35" />
          </clipPath>
        </defs> */}

        {/* Background rect */}
        <rect
          x="5"
          y="5"
          width="150"
          height="60"
          rx="10"
          ry="10"
          fill="#f8f8f8"
          stroke="black"
          strokeWidth="1"
        />

        {/* Primary Header */}
        <rect
          x="5"
          y="4"
          width="150"
          height="20"
          rx="10"
          ry="10"
          fill={statusColor}
          stroke="#ccc"
          strokeWidth="1"
          strokeOpacity="0"
        />
        <text
          x="75"
          y="16"
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize="8"
          fontWeight="bold"
          fill="white"
        >
          {nodeName} / {serverType}
        </text>

        {/* Standby Row */}
        <text
          x="20"
          y="32"
          textAnchor="right"
          dominantBaseline="middle"
          fontSize="7"
          fontWeight="normal"
          fill="#333"
        >
          {standbyType} - {data?.standby_node_name || 'N/A'}
        </text>

        {/* Node icon */}
        <image href={nodeIcon} x="110" y="33" width="30" height="40" />

        {/* Node type label */}
        <text
          x="145"
          y="45"
          textAnchor="end"
          dominantBaseline="baseline"
          fontSize="8"
          fill="#0d6efd"
          fontStyle="small-caps"
          fontWeight="bold"
        >
          FU SERVER
        </text>

        {/* Mini Rack Skeleton */}
        <g transform="translate(20, 40)">
          <MiniRackSkeleton />
        </g>
      </svg>
    </div>
  );
};

export default FnmuxFieldUnitServer;