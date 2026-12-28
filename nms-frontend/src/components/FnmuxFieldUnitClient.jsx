import React, { useState, useEffect } from 'react';
import nodeIcon from '../assets/nodelogo.png';

const FnmuxFieldUnitClient = ({ data }) => {
  // Use station_primary_id or name for header, remove "Client"
  const [nodeName, setNodeName] = useState(data?.stationName || data?.name || 'FNMUX FIELD UNIT');

  useEffect(() => {
    setNodeName(data?.stationName || data?.name || 'FNMUX FIELD UNIT');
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

  const nodeStyle = {
    borderRadius: '10px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    border: data.isHighlighted ? '2px solid blue' : 'none',
    boxShadow: data.isHighlighted ? '0 0 10px blue' : 'none',
    backgroundColor: '#f0f8ff', // Light blue for FIELD UNIT Client
  };

  return (
    <div className="image-node" style={nodeStyle}>
      <svg
        viewBox="5 20 150 20"
        width="160"
        height="54.5"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect
          x="5"
          y="5"
          width="150"
          height="50"
          rx="10"
          ry="10"
          fill="#f8f8f8"
          stroke="black"
          strokeWidth="1"
        />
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
        <image href={nodeIcon} x="110" y="22" width="30" height="40" />
        <text
          x="80"
          y="18"
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize="10"
          fontWeight="bold"
          fill="white"
        >
          {nodeName}
        </text>
        {/* <text
          x="150"
          y="35"
          textAnchor="end"
          dominantBaseline="baseline"
          fontSize="8"
          fill="#777"
        >
          FNMUX FIELD UNIT
        </text> */}
        {/* New: Client status in body */}
        <text
          x="125"
          y="33"
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize="8"
          fill="#0d6efd"
          fontStyle="small-caps"
          fontWeight="bold" 
        >
          CLIENT
        </text>
        <rect
          x="21"
          y="31"
          width="23"
          height="12"
          rx="3"
          ry="3"
          fill="none"
          stroke="#777"
          strokeWidth="0.5"
        />
        <circle cx="25" cy="35" r="1" fill="#777" strokeWidth="0.5" />
        <circle cx="30" cy="35" r="1" fill="#777" strokeWidth="0.5" />
        <circle cx="35" cy="35" r="1" fill="#777" strokeWidth="0.5" />
        <circle cx="25" cy="40" r="1" fill="#777" strokeWidth="0.5" />
        <circle cx="30" cy="40" r="1" fill="#777" strokeWidth="0.5" />
        <circle cx="35" cy="40" r="1" fill="#777" strokeWidth="0.5" />
        <circle cx="40" cy="35" r="1" fill="#777" strokeWidth="0.5" />
        <circle cx="40" cy="40" r="1" fill="#777" strokeWidth="0.5" />
        <g transform="translate(50, 30)">
          <rect
            x="1"
            y="6"
            width="5"
            height="5"
            fill="#f0f0f0"
            stroke="#999"
            strokeWidth="0.5"
          />
          <rect
            x="2"
            y="7"
            width="3"
            height="3"
            fill="#ccc"
          />
        </g>
      </svg>
    </div>
  );
};

export default FnmuxFieldUnitClient;