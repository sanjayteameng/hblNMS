import React, { useState, useEffect } from 'react';
import nodeIcon from '../assets/nodelogo.png';

const TL5080 = ({ data }) => {
  const [nodeName, setNodeName] = useState(data?.name || 'TL5080 Device');

  useEffect(() => {
    setNodeName(data?.name || 'TL5080 Device');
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
    backgroundColor: 'lightgray', // Changed background for differentiation
  };

  return (
    <div className="image-node" style={nodeStyle}>
      <svg
        viewBox="5 20 150 20"
        width="160"
        height="54.5"
        xmlns="http://www.w3.org/2000/svg"
      >
          {/* Device Body (Rounded Rectangle) */} 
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
          {/* Header Section - Color Toggles based on status */} 
        <rect
          x="5"
          y="4"
          width="150"
          height="20"
          rx="10"
          ry="10"
          fill={statusColor} // Use statusHeaderColor here!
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
          {/* Company Name */} 
        <text
          x="150"
          y="35"
          textAnchor="end"
          dominantBaseline="baseline"
          fontSize="8"
          fill="#777"
        >
          Teamlink 5080
        </text>
          {/* LED Border Rectangle */} 
        <rect
          x="21" // Adjust x to align with the leftmost LED
          y="31" // Adjust y to be slightly above the top row of LEDs
          width="23" // Adjust width to enclose all 3 LEDs in a row + some padding
          height="12" // Adjust height to enclose both rows of LEDs + some padding
          rx="3" // Rounded corner radius
          ry="3" // Rounded corner radius
          fill="none" // Make it a border, not a filled rectangle
          stroke="#777" // Border color
          strokeWidth="0.5" // Border thickness
        />
          {/* Dummy LEDs - Row of 3 */}
        {/*   <circle cx="25" cy="35" r="1" fill="#ddd" stroke="#999" strokeWidth="0.5" />
  <circle cx="30" cy="35" r="1" fill="#ddd" stroke="#999" strokeWidth="0.5" />
  <circle cx="35" cy="35" r="1" fill="#ddd" stroke="#999" strokeWidth="0.5" />


  <circle cx="25" cy="40" r="1" fill="#ddd" stroke="#999" strokeWidth="0.5" />
  <circle cx="30" cy="40" r="1" fill="#ddd" stroke="#999" strokeWidth="0.5" />
  <circle cx="35" cy="40" r="1" fill="#ddd" stroke="#999" strokeWidth="0.5" /> */}
          <circle cx="25" cy="35" r="1" fill="#777" strokeWidth="0.5" />
          <circle cx="30" cy="35" r="1" fill="#777" strokeWidth="0.5" />
          <circle cx="35" cy="35" r="1" fill="#777" strokeWidth="0.5" />
          <circle cx="25" cy="40" r="1" fill="#777" strokeWidth="0.5" />
          <circle cx="30" cy="40" r="1" fill="#777" strokeWidth="0.5" />
          <circle cx="35" cy="40" r="1" fill="#777" strokeWidth="0.5" />
          <circle cx="40" cy="35" r="1" fill="#777" strokeWidth="0.5" />
          <circle cx="40" cy="40" r="1" fill="#777" strokeWidth="0.5" /> 
        {/* Console Port Icon */} 
        <g transform="translate(50, 30)">
          {/* Group to position the whole icon */}   
          <rect
            x="1"
            y="6"
            width="5"
            height="5"
            fill="#f0f0f0"
            stroke="#999"
            strokeWidth="0.5"
          />
          
          <rect // Inset rectangle to suggest port opening
            x="2"
            y="7"
            width="3"
            height="3"
            fill="#ccc"
          />
           
        </g>
          {/* Optional: Line Separator below Header */}
        {/*   <line x1="10" y1="25" x2="150" y2="25" stroke="#ccc" strokeWidth="0.5" stroke-dasharray="3,2"/> */}
      </svg>
             
    </div>
  );
};

export default TL5080;