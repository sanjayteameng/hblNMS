import React, { useState, useEffect } from 'react';
import nodeIcon from '../assets/nodelogo.png';

const NodeIcon5080 = ({ data }) => {
  // Use station_primary_id or name for header, remove "Client"
  const [nodeName, setNodeName] = useState(data?.stationName || data?.name || '5022');

  useEffect(() => {
    setNodeName(data?.stationName || data?.name || '5022');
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
  const getPortColor = (index) => {
    const status = data.portStatus?.[`eth_link${index + 1}`];
    return status === 'up' ? '#16a34a' : status === 'down' ? '#dc2626' : '#808080';
  };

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
          Teamlink 5080
        </text>
                {/* Ethernet label */}
<text
  x="8"
  y="34"
  fontSize="4"
  fontWeight="bold"
  fill="#333"
  dominantBaseline="middle"
>
  Eth
</text>
    {/* Eight smaller Ethernet ports */}
{[16, 26, 36, 46, 56, 66, 76, 86].map((x, index) => (
  <g key={index} transform={`translate(${x}, 32)`}>
    <path
      d="
        M 0 0
        H 7
        V 5
        H 6
        V 7
        H 1
        V 5
        H 0
        Z
      "
      fill={getPortColor(index)}
      stroke="#171717"
      strokeWidth="0.5"
      strokeLinejoin="round"
    />
               {/* Port number */}
    <text
      x="3"
      y="-2"
      textAnchor="middle"
      fontSize="4"
      fontWeight="bold"
      fill="#333"
    >
      {index + 1}
    </text>
  </g>
))}
      </svg>
    </div>
  );
};

export default NodeIcon5080;
