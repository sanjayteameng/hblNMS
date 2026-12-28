import React, { useEffect, useState } from 'react';
import nodeIcon from '../assets/nodelogo.png';

const NodeIconGeneric = ({ data }) => {
  const [nodeName, setNodeName] = useState(
    data?.stationName || data?.name || data?.device_model || 'Node',
  );

  useEffect(() => {
    setNodeName(data?.stationName || data?.name || data?.device_model || 'Node');
  }, [data]);

  let statusColor = 'black';
  if (data.pingStatus === 'Alive') statusColor = 'green';
  else if (
    data.pingStatus === 'Timeout' ||
    data.pingStatus === 'Error' ||
    data.pingStatus === 'Unreachable'
  )
    statusColor = 'red';

  const nodeStyle = {
    borderRadius: '10px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    border: data.isHighlighted ? '2px solid blue' : 'none',
    boxShadow: data.isHighlighted ? '0 0 10px blue' : 'none',
    backgroundColor: '#f8f8f8',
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
      </svg>
    </div>
  );
};

export default NodeIconGeneric;

