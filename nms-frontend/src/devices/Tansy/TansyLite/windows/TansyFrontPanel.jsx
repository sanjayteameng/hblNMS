import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, RefreshCw, Bold } from 'lucide-react';
import { toast } from 'react-toastify';
import axios from 'axios';
import { API_BASE_URL } from '../../../../config';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';

const CARD_TYPE_MAP = {
  1: 'ScadaEth',           // ScadaEth
  2: 'FXO4FXSPanel',       // FXO4FXSPanel
  3: 'EM',            // 4 E&M
  4: 'EM4Quad',            // EM4Quad
  9: 'V35',           
  10: 'SPDEth',
  11: 'FXO',
  12: 'FXS',
  13: 'EMInterface',
  14: 'RS232',
  15: 'NoCard',
};
// ====================== SVG LED ======================
const SVGLED = ({ isOn, size = 12, color = "green", blinking = false }) => {

  let fillColor = "#333333";
  let glow = "none";

  if (isOn) {
    switch (color) {
      case "red":
        fillColor = "#ff0000";
        glow = "drop-shadow(0 0 4px #ff0000)";
        break;

      case "green":
        fillColor = "#00ff00";
        glow = "drop-shadow(0 0 4px #00ff00)";
        break;

      case "neutral":
      default:
        fillColor = "#C0C0C0";
        glow = "none";
        break;
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      style={{ filter: glow }}
    >
      <circle
        cx="6"
        cy="6"
        r="5"
        fill={fillColor}
        stroke="#666"
        strokeWidth="1"
      />

      {isOn && color !== "neutral" && (
        <circle
          cx="6"
          cy="6"
          r="3"
          fill="rgba(255,255,255,0.5)"
        />
      )}
    </svg>
  );
};

// ====================== PATTERN GRID ======================
const PatternGrid = ({ x, y, width, height }) => {
  const gridSize = 25;
  const rows = Math.floor(height / gridSize);
  const cols = Math.floor(width / gridSize);

  return (
    <g>
      {Array.from({ length: rows }).map((_, rowIndex) =>
        Array.from({ length: cols }).map((_, colIndex) => (
          <rect
            key={`${rowIndex}-${colIndex}`}
            x={x + colIndex * gridSize}
            y={y + rowIndex * gridSize}
            width={gridSize - 1}
            height={gridSize - 1}
            fill={colIndex % 2 === rowIndex % 2 ? '#ccc' : '#e0e0e0'}
          />
        ))
      )}
    </g>
  );
};

// ====================== POWER SUPPLY PANEL ======================
const PowerSupplyPanel = ({
  x,
  y,
  size = 'medium',
  id,
  powerSupplyStatuses = { PS1Status: 0, PS2Status: 0 },
  masterLedStatus = 0,
  slaveLedStatus = 0,
}) => {
  const dimensions = {
    small: { width: 150, height: 110, fontSize: 10, titleY: 25, ledY: 35 },
    medium: { width: 170, height: 130, fontSize: 10, titleY: 25, ledY: 35 },
    large: { width: 150, height: 200, fontSize: 11, titleY: 30, ledY: 40 },
  };

  const { width, height, fontSize, titleY, ledY } = dimensions[size];

  const getPanelLabel = (id) => {
    switch (id) {
      case 'PS1': return 'PWR Supply';
      case 'PS2': return 'PWR Supply';
      case 'PS3': return 'PWR Supply';
      default: return 'Power Supply';
    }
  };

  return (
    <svg x={x} y={y} width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <defs>
        <filter id="shadow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="rgba(0,0,0,0.2)" />
        </filter>
        <filter id="led-glow">
          <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#00ff00" floodOpacity="0.5" />
        </filter>
      </defs>

      <rect
        x="2" y="2"
        width={width - 4} height={height - 4}
        fill="#e0e0e0"
        stroke="#000000"
        strokeWidth="2"
        rx="4"
        filter="url(#shadow)"
      />

      <text
      x={width / 2}
      y={height / 2}  
      fontFamily="Arial" fontSize={fontSize} fontWeight="bold"
        textAnchor="middle" fill="#ff0000"
      >
        {getPanelLabel(id)}
      </text>

      {(id === 'PS1' || id === 'PS2' || id === 'PS3') && (
        <>
          {/* <text x={width/2 - 30} y={ledY + 13} fontSize={fontSize-2} fontWeight="bold" textAnchor="middle">110VDC</text>
          <text x={width/2 + 30} y={ledY + 13} fontSize={fontSize-2} fontWeight="bold" textAnchor="middle">24VDC</text>
          
          <rect
            x="20" y={ledY + 35} width="110" height="30"
            fill="#00ff00"
            stroke="#000" strokeWidth="1" rx="2"
            filter="url(#led-glow)"
          /> */}
        </>
      )}
    </svg>
  );
};
// ====================== OPTICAL PORT ======================
const OpticalPort = ({ 
  portId = 'optical1', 
  nodeId = '', 
  opticalStatus,
  statusKey = null 
}) => {

  // Get the correct OID value
  const statusValue = statusKey && opticalStatus ? opticalStatus[statusKey] ?? 1 : 1;

  // 0 = Green, 1 or others = No color (dark)
  const isActive = statusValue === 0;

  return (
    <svg width="160" height="85" viewBox="0 0 220 170" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="opticBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#777" />
          <stop offset="100%" stopColor="#444" />
        </linearGradient>
        <linearGradient id="opticSlot" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#111" />
          <stop offset="100%" stopColor="#000" />
        </linearGradient>
      </defs>

      <g transform="translate(10, 20)">
        {/* Main Body */}
        <rect
          x="10" y="20"
          width="180" height="80"
          rx="8" ry="8"
          fill="url(#opticBody)"
          stroke="#222"
          strokeWidth="2"
        />

        {/* Slot Area */}
        <rect
          x="50" y="40"
          width="100" height="40"
          rx="5" ry="5"
          fill="url(#opticSlot)"
          stroke="#999"
          strokeWidth="2"
        />

        <line x1="50" y1="40" x2="150" y2="40" stroke="#666" strokeWidth="1" />
        <line x1="50" y1="80" x2="150" y2="80" stroke="#222" strokeWidth="1" />

        {/* Status LEDs - Controlled by OID */}
        <circle
          cx="75" cy="60" r="9"
          fill={isActive ? '#00ff00' : '#333333'}
          stroke="#ccc" strokeWidth="1"
        />
        <circle
          cx="125" cy="60" r="9"
          fill={isActive ? '#00ff00' : '#333333'}
          stroke="#ccc" strokeWidth="1"
        />

        {/* Label */}
        {/* {(nodeId === 'MAIN-3' || nodeId === 'MAIN-9') && (
          <text
            x="100" y="130"
            fontFamily="Arial"
            fontSize="11"
            fill="#000"
            fontWeight="600"
            textAnchor="middle"
          >
            {portId === 'optical1' ? 'OPT1' : 'OPT2'}
          </text>
        )} */}
      </g>
    </svg>
  );
};

// ====================== E & M SLOTS PANEL ======================
const EM4Quad = () => {
  return (
    <svg 
      viewBox="0 0 700 200" 
      width="420"      // ← Reduced Width
      height="145"     // ← Reduced Height
      xmlns="http://www.w3.org/2000/svg"
      
    >
      <defs>
  <linearGradient id="metallic-panel" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stopColor="#f8f9fa" />
    <stop offset="20%" stopColor="#e9ecef" />
    <stop offset="50%" stopColor="#ced4da" />
    <stop offset="80%" stopColor="#adb5bd" />
    <stop offset="100%" stopColor="#6c757d" />
  </linearGradient>
</defs>
      {/* Chassis */}
      <rect x="10" y="20" width="375" height="95" rx="6" fill="#ffffff" stroke="#888" strokeWidth="1.5" />

      {/* Screw */}
      {/* <circle cx="58" cy="58" r="9" fill="#b0b0a8" stroke="#888" strokeWidth="1" />
      <circle cx="58" cy="58" r="3.5" fill="#999" stroke="#777" strokeWidth="0.8" /> */}

      {/* Left Label - Smaller Font */}
  <g transform="scale(0.9) translate(7, 2)">
  {["E & M 4 PORT+", "QUAD 4 PORT", "RJ45", "1,2 & 4,5 E&M", "3,6 & 7,8 QUAD"].map((t, i) => (
    <text 
      key={i} 
      x="62" 
      y={82 + i * 9.5} 
      fontSize={i < 3 ? "8.5" : "7.8"} 
      fill="#1a1a1a" 
      fontFamily="monospace" 
      fontWeight={i < 3 ? "bold" : "normal"} 
      textAnchor="middle"
    >
      {t}
    </text>
  ))}
</g>

      {/* Dark Panel */}
      <rect x="115" y="25" width="258" height="68" rx="4" fill="url(#metallic-panel)" stroke="#555" strokeWidth="1.2" />

      {/* Ports - Smaller */}
       {[0, 1, 2, 3].map((port) => {
        const xBase = 125 + port * 60;   // Kept spacing same / slightly reduced
        const yOffset = -2;

        return (
          <g key={`ethernet-${port}`}>
            <defs>
              <linearGradient id={`silver-${port}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f8f9fa" />
                <stop offset="20%" stopColor="#e9ecef" />
                <stop offset="50%" stopColor="#dee2e6" />
                <stop offset="80%" stopColor="#adb5bd" />
                <stop offset="100%" stopColor="#868e96" />
              </linearGradient>
            </defs>

            {/* EVEN BIGGER Outer Silver Frame */}
            <rect
              x={xBase}
              y={34 + yOffset}
              width="58"        // ← Increased width
              height="54"       // ← Increased height
              rx="5"
              ry="5"
              fill={`url(#silver-${port})`}
              stroke="#6c757d"
              strokeWidth="1.4"
            />

            {/* Silver Highlight */}
            <rect
              x={xBase}
              y={34 + yOffset}
              width="58"
              height="5"
              rx="5"
              fill="#ffffff"
              opacity="0.75"
            />

            {/* Bigger Black Port Housing */}
            {/* <rect
              x={xBase + 5}
              y={39 + yOffset}
              width="48"
              height="42"
              rx="3"
              fill="#2F2F37"
              stroke="#1a1a1a"
              strokeWidth="0.7"
            /> */}

            {/* Bevel Effect */}
            {/* <path
              d={`M${xBase + 5},${39 + yOffset} H${xBase + 47} L${xBase + 44},${46 + yOffset} H${xBase + 8} Z`}
              fill="rgba(0,0,0,0.32)"
            /> */}

            {/* Much Bigger Ethernet Icon */}
           <g
  transform={`
    translate(${xBase + 29}, ${61 + yOffset})
    rotate(180)
    scale(4)
  `}
>
  <g transform="translate(-8,-8)">
              <path
                d="M14 13.5v-7a0.5 0.5 0 0 0-.5-.5H12V4.5a0.5 0.5 0 0 0-.5-.5h-1v-.5A0.5 0.5 0 0 0 10 3H6a0.5 0.5 0 0 0-.5.5V4h-1a0.5 0.5 0 0 0-.5.5V6H2.5a0.5 0.5 0 0 0-.5.5v7a0.5 0.5 0 0 0 .5.5h11a0.5 0.5 0 0 0 .5-.5Z"
                fill="#000000"
              />
              </g>
            </g>

            
          </g>
        );
      })}

      {/* Port Labels - Smaller */}
      {["E & M 1", "E & M 2", "E & M 3", "E & M 4"].map((label, idx) => (
        <text 
          key={idx} 
          x={155 + idx * 60} 
          y="110" 
          fontSize="11.5" 
          fill="#1a1a1a" 
          fontFamily="Arial" 
          fontWeight="bold" 
          textAnchor="middle"
        >
          {label}
        </text>
      ))}
    </svg>
  );
};
// ====================== FXO PANEL ======================
const FXOPanel = ({ slotNumber }) => {
  return (
    <svg 
      viewBox="0 0 700 200" 
      width="420"
      height="145"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="metallic-panel" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f8f9fa" />
          <stop offset="20%" stopColor="#e9ecef" />
          <stop offset="50%" stopColor="#ced4da" />
          <stop offset="80%" stopColor="#adb5bd" />
          <stop offset="100%" stopColor="#6c757d" />
        </linearGradient>
      </defs>

      {/* Chassis */}
      <rect x="10" y="20" width="375" height="95" rx="6" fill="#ffffff"  stroke="#888"strokeWidth="1.5"  />

    {/* Left Label */}
<g transform="scale(0.9) translate(7, 2)">
  <text
    x="62"
    y="98"
    fontSize="13"
    fill="#1a1a1a"
    fontFamily="Aerial"
    fontWeight="bold"
    textAnchor="middle"
  >
    FXO
  </text>
</g>

      {/* Metallic Panel */}
      <rect x="115" y="25" width="220" height="68" rx="4" fill="url(#metallic-panel)" stroke="#555" strokeWidth="1.2" />

      {/* 3 Ports */}
      {[0, 1, 2].map((port) => {
        const xBase = 130 + port * 65;   // Adjusted spacing for 3 ports
        return (
          <g key={`fxo-port-${port}`}>
            <defs>
              <linearGradient id={`silver-fxo-${port}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f8f9fa" />
                <stop offset="20%" stopColor="#e9ecef" />
                <stop offset="50%" stopColor="#dee2e6" />
                <stop offset="80%" stopColor="#adb5bd" />
                <stop offset="100%" stopColor="#868e96" />
              </linearGradient>
            </defs>

            <rect
              x={xBase}
              y="34"
              width="58"
              height="54"
              rx="5"
              ry="5"
              fill={`url(#silver-fxo-${port})`}
              stroke="#6c757d"
              strokeWidth="1.4"
            />

            <rect
              x={xBase}
              y="34"
              width="58"
              height="5"
              rx="5"
              fill="#ffffff"
              opacity="0.75"
            />

            {/* Ethernet / RJ11 Icon (smaller) */}
            <g transform={`translate(${xBase + 29}, 61) rotate(180) scale(3.8)`}>
              <g transform="translate(-8,-8)">
                <path
                  d="M14 13.5v-7a0.5 0.5 0 0 0-.5-.5H12V4.5a0.5 0.5 0 0 0-.5-.5h-1v-.5A0.5 0.5 0 0 0 10 3H6a0.5 0.5 0 0 0-.5.5V4h-1a0.5 0.5 0 0 0-.5.5V6H2.5a0.5 0.5 0 0 0-.5.5v7a0.5 0.5 0 0 0 .5.5h11a0.5 0.5 0 0 0 .5-.5Z"
                  fill="#000000"
                />
              </g>
            </g>
          </g>
        );
      })}

      {/* Port Labels */}
      {["9-10", "5-8", "1-4"].map((label, idx) => (
        <text 
          key={idx} 
          x={155 + idx * 65} 
          y="110" 
          fontSize="13" 
          fill="#1a1a1a" 
          fontFamily="Arial" 
          fontWeight="bold" 
          textAnchor="middle"
        >
          {label}
        </text>
      ))}

      {/* Slot Number */}
      {/* {slotNumber && (
        <text 
          x="190" 
          y="12" 
          fontSize="11" 
          fontWeight="bold" 
          fill="#333" 
          textAnchor="middle"
        >
          SLOT {slotNumber}
        </text>
      )} */}
    </svg>
  );
};
// ====================== RS232 PANEL ======================
const RS232Panel = ({ slotNumber }) => {
  return (
    <svg 
      viewBox="0 0 700 200" 
      width="420"
      height="145"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="metallic-panel" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f8f9fa" />
          <stop offset="20%" stopColor="#e9ecef" />
          <stop offset="50%" stopColor="#ced4da" />
          <stop offset="80%" stopColor="#adb5bd" />
          <stop offset="100%" stopColor="#6c757d" />
        </linearGradient>
      </defs>

      {/* Chassis */}
      <rect x="10" y="20" width="375" height="95" rx="6" fill="#ffffff" stroke="#888" strokeWidth="1.5" />

{/* Left Label */}
<g transform="scale(0.9) translate(7, 2)">
  <text 
    x="62" 
    y="95" 
    fontSize="13" 
    fill="#1a1a1a" 
    fontFamily="Aerial" 
    fontWeight="bold" 
    textAnchor="middle"
  >
    RS232
  </text>
</g>

      {/* Metallic Panel */}
      <rect x="115" y="25" width="220" height="68" rx="4" fill="url(#metallic-panel)" stroke="#555" strokeWidth="1.2" />

     {[0, 1, 2].map((port) => {
        const xBase = 130 + port * 65;   // Adjusted spacing for 3 ports
        return (
          <g key={`fxo-port-${port}`}>
            <defs>
              <linearGradient id={`silver-fxo-${port}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f8f9fa" />
                <stop offset="20%" stopColor="#e9ecef" />
                <stop offset="50%" stopColor="#dee2e6" />
                <stop offset="80%" stopColor="#adb5bd" />
                <stop offset="100%" stopColor="#868e96" />
              </linearGradient>
            </defs>

            <rect
              x={xBase}
              y="34"
              width="58"
              height="54"
              rx="5"
              ry="5"
              fill={`url(#silver-fxo-${port})`}
              stroke="#6c757d"
              strokeWidth="1.4"
            />

            <rect
              x={xBase}
              y="34"
              width="58"
              height="5"
              rx="5"
              fill="#ffffff"
              opacity="0.75"
            />

            {/* Ethernet / RJ11 Icon (smaller) */}
            <g transform={`translate(${xBase + 29}, 61) rotate(180) scale(3.8)`}>
              <g transform="translate(-8,-8)">
                <path
                  d="M14 13.5v-7a0.5 0.5 0 0 0-.5-.5H12V4.5a0.5 0.5 0 0 0-.5-.5h-1v-.5A0.5 0.5 0 0 0 10 3H6a0.5 0.5 0 0 0-.5.5V4h-1a0.5 0.5 0 0 0-.5.5V6H2.5a0.5 0.5 0 0 0-.5.5v7a0.5 0.5 0 0 0 .5.5h11a0.5 0.5 0 0 0 .5-.5Z"
                  fill="#000000"
                />
              </g>
            </g>
          </g>
        );
      })}

      {/* Port Labels */}
      {["PORT 5&6", "PORT 3&4", "PORT 1&2"].map((label, idx) => (
        <text 
          key={idx} 
          x={155 + idx * 65} 
          y="110" 
          fontSize="11" 
          fill="#1a1a1a" 
          fontFamily="Arial" 
          fontWeight="bold" 
          textAnchor="middle"
        >
          {label}
        </text>
      ))}

      {/* Slot Number */}
      {/* {slotNumber && (
        <text 
          x="190" 
          y="12" 
          fontSize="11" 
          fontWeight="bold" 
          fill="#333" 
          textAnchor="middle"
        >
          SLOT {slotNumber}
        </text>
      )} */}
    </svg>
  );
};
// ====================== SPD ETH PANEL ======================
const EthPanel = ({ slotNumber }) => {
  return (
    <svg 
      viewBox="0 0 700 200" 
      width="420"
      height="145"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="metallic-panel" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f8f9fa" />
          <stop offset="20%" stopColor="#e9ecef" />
          <stop offset="50%" stopColor="#ced4da" />
          <stop offset="80%" stopColor="#adb5bd" />
          <stop offset="100%" stopColor="#6c757d" />
        </linearGradient>
      </defs>

      {/* Chassis */}
      <rect x="10" y="20" width="375" height="95" rx="6" fill="#ffffff" stroke="#888" strokeWidth="1.5" />

      {/* Left Label */}
      <g transform="scale(0.9) translate(7, 2)">
        <text 
          x="62" 
          y="95" 
          fontSize="13" 
          fill="#1a1a1a" 
          fontFamily="Arial" 
          fontWeight="bold" 
          textAnchor="middle"
        >
          SPD ETH
        </text>
      </g>

      {/* Metallic Panel */}
      <rect x="115" y="25" width="220" height="68" rx="4" fill="url(#metallic-panel)" stroke="#555" strokeWidth="1.2" />

      {/* 3 Ports */}
      {[0, 1, 2].map((port) => {
        const xBase = 130 + port * 65;
        return (
          <g key={`spd-port-${port}`}>
            <rect
              x={xBase}
              y="34"
              width="58"
              height="54"
              rx="5"
              ry="5"
              fill="#e9ecef"
              stroke="#6c757d"
              strokeWidth="1.4"
            />

            <rect
              x={xBase}
              y="34"
              width="58"
              height="5"
              rx="5"
              fill="#ffffff"
              opacity="0.75"
            />

            {/* Ethernet Icon */}
            <g transform={`translate(${xBase + 29}, 61)  scale(3.8)`}>
              <g transform="translate(-8,-8)">
                <path
                  d="M14 13.5v-7a0.5 0.5 0 0 0-.5-.5H12V4.5a0.5 0.5 0 0 0-.5-.5h-1v-.5A0.5 0.5 0 0 0 10 3H6a0.5 0.5 0 0 0-.5.5V4h-1a0.5 0.5 0 0 0-.5.5V6H2.5a0.5 0.5 0 0 0-.5.5v7a0.5 0.5 0 0 0 .5.5h11a0.5 0.5 0 0 0 .5-.5Z"
                  fill="#000000"
                />
                {/* ===== LEFT LED ===== */}
  <circle
      cx="2.9"
      cy="4.9"
      r="1"
      fill="#00ff00"
      stroke="#333"
      strokeWidth="0.2"
      // style={{ filter: "drop-shadow(0 0 1.5px #00ff00)" }}
    />
  <circle cx="3" cy="2.85" r="0.25" fill="rgba(255,255,255,0.5)" />

  {/* ===== RIGHT LED ===== */}
  <circle
      cx="13.2"
      cy="4.9"
      r="1"
      fill="#00ff00"
      stroke="#333"
      strokeWidth="0.2"
      // style={{ filter: "drop-shadow(0 0 1.5px #00ff00)" }}
    />
  <circle cx="6" cy="2.9" r="0.25" fill="rgba(255,255,255,0.5)" />

  {/* ===== Metallic Pins ===== */}
 {Array.from({ length: 8 }).map((_, pin) => (
      <rect
        key={`pin-${pin}`}
        x={3 + pin * 1.3}     // Adjusted spacing
        y="10.5"
        width="0.95"             // ← Increased width
        height="2.8"             // ← Increased height (longer pins)
        rx="0.25"
        fill="#e0b53d"
        stroke="#b38b2e"
        strokeWidth="0.2"
      />
  ))}
              </g>
              
            </g>
          </g>
        );
      })}

      {/* Port Labels */}
      {["SPD P1 LNK", "SPD P2 LNK", "SPD P3 LNK"].map((label, idx) => (
        <text 
          key={idx} 
          x={155 + idx * 65} 
          y="110" 
          fontSize="10" 
          fill="#1a1a1a" 
          fontFamily="Arial" 
          fontWeight="bold" 
          textAnchor="middle"
        >
          {label}
        </text>
      ))}

      {/* Slot Number */}
      {slotNumber && (
        <text 
          x="190" 
          y="12" 
          fontSize="11" 
          fontWeight="bold" 
          fill="#333" 
          textAnchor="middle"
        >
          SLOT {slotNumber}
        </text>
      )}
    </svg>
  );
};
// ====================== FXO CONN PANEL (2 Ports) ======================
const FXO4FXSPanel = ({ slotNumber }) => {
  return (
    <svg 
      viewBox="0 0 700 200" 
      width="420"
      height="145"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="metallic-panel" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f8f9fa" />
          <stop offset="20%" stopColor="#e9ecef" />
          <stop offset="50%" stopColor="#ced4da" />
          <stop offset="80%" stopColor="#adb5bd" />
          <stop offset="100%" stopColor="#6c757d" />
        </linearGradient>
      </defs>

      {/* Chassis */}
      <rect x="10" y="20" width="375" height="95" rx="6" fill="#ffffff" stroke="#888" strokeWidth="1.5" />

      {/* Left Label */}
      <g transform="scale(0.9) translate(7, 2)">
        <text 
          x="62" 
          y="95" 
          fontSize="13" 
          fill="#1a1a1a" 
          fontFamily="Arial" 
          fontWeight="bold" 
          textAnchor="middle"
        >
          FXO CONN
        </text>
      </g>

      {/* Metallic Panel */}
      <rect x="115" y="25" width="220" height="68" rx="4" fill="url(#metallic-panel)" stroke="#555" strokeWidth="1.2" />

      {/* 2 Ports */}
      {[0, 1].map((port) => {
        const xBase = 145 + port * 85;   // Wider spacing for 2 ports
        return (
          <g key={`fxoconn-port-${port}`}>
            <rect
              x={xBase}
              y="34"
              width="58"
              height="54"
              rx="5"
              ry="5"
              fill="#e9ecef"
              stroke="#6c757d"
              strokeWidth="1.4"
            />

            <rect
              x={xBase}
              y="34"
              width="58"
              height="5"
              rx="5"
              fill="#ffffff"
              opacity="0.75"
            />

            {/* Port Icon */}
            <g transform={`translate(${xBase + 29}, 61) rotate(180) scale(3.8)`}>
              <g transform="translate(-8,-8)">
                <path
                  d="M14 13.5v-7a0.5 0.5 0 0 0-.5-.5H12V4.5a0.5 0.5 0 0 0-.5-.5h-1v-.5A0.5 0.5 0 0 0 10 3H6a0.5 0.5 0 0 0-.5.5V4h-1a0.5 0.5 0 0 0-.5.5V6H2.5a0.5 0.5 0 0 0-.5.5v7a0.5 0.5 0 0 0 .5.5h11a0.5 0.5 0 0 0 .5-.5Z"
                  fill="#000000"
                />
              </g>
            </g>
          </g>
        );
      })}

      {/* Port Labels */}
      {["FXO", "FXS"].map((label, idx) => (
        <text 
          key={idx} 
          x={175 + idx * 85} 
          y="110" 
          fontSize="11.5" 
          fill="#1a1a1a" 
          fontFamily="Arial" 
          fontWeight="bold" 
          textAnchor="middle"
        >
          {label}
        </text>
      ))}

      {/* Slot Number */}
      {/* {slotNumber && (
        <text 
          x="190" 
          y="12" 
          fontSize="11" 
          fontWeight="bold" 
          fill="#333" 
          textAnchor="middle"
        >
          SLOT {slotNumber}
        </text>
      )} */}
    </svg>
  );
};
// ====================== FXS PANEL ======================
const FXSPanel = ({ slotNumber }) => {
  return (
    <svg 
      viewBox="0 0 700 200" 
      width="420"
      height="145"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="metallic-panel" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f8f9fa" />
          <stop offset="20%" stopColor="#e9ecef" />
          <stop offset="50%" stopColor="#ced4da" />
          <stop offset="80%" stopColor="#adb5bd" />
          <stop offset="100%" stopColor="#6c757d" />
        </linearGradient>
      </defs>

      {/* Chassis */}
      <rect x="10" y="20" width="375" height="95" rx="6" fill="#ffffff" stroke="#888" strokeWidth="1.5" />

      {/* Left Label */}
      <g transform="scale(0.9) translate(7, 2)">
        <text 
          x="62" 
          y="95" 
          fontSize="13" 
          fill="#1a1a1a" 
          fontFamily="Arial" 
          fontWeight="bold" 
          textAnchor="middle"
        >
          FXS
        </text>
      </g>

      {/* Metallic Panel */}
      <rect x="115" y="25" width="220" height="68" rx="4" fill="url(#metallic-panel)" stroke="#555" strokeWidth="1.2" />

      {/* 3 Ports */}
      {[0, 1, 2].map((port) => {
        const xBase = 130 + port * 65;
        return (
          <g key={`fxs-port-${port}`}>
            <rect
              x={xBase}
              y="34"
              width="58"
              height="54"
              rx="5"
              ry="5"
              fill="#e9ecef"
              stroke="#6c757d"
              strokeWidth="1.4"
            />

            <rect
              x={xBase}
              y="34"
              width="58"
              height="5"
              rx="5"
              fill="#ffffff"
              opacity="0.75"
            />

            {/* Port Icon */}
            <g transform={`translate(${xBase + 29}, 61) rotate(180) scale(3.8)`}>
              <g transform="translate(-8,-8)">
                <path
                  d="M14 13.5v-7a0.5 0.5 0 0 0-.5-.5H12V4.5a0.5 0.5 0 0 0-.5-.5h-1v-.5A0.5 0.5 0 0 0 10 3H6a0.5 0.5 0 0 0-.5.5V4h-1a0.5 0.5 0 0 0-.5.5V6H2.5a0.5 0.5 0 0 0-.5.5v7a0.5 0.5 0 0 0 .5.5h11a0.5 0.5 0 0 0 .5-.5Z"
                  fill="#000000"
                />
              </g>
            </g>
          </g>
        );
      })}

      {/* Port Labels */}
      {["1-4", "5-8", "9-10"].map((label, idx) => (
        <text 
          key={idx} 
          x={155 + idx * 65} 
          y="110" 
          fontSize="11.5" 
          fill="#1a1a1a" 
          fontFamily="Arial" 
          fontWeight="bold" 
          textAnchor="middle"
        >
          {label}
        </text>
      ))}

      {/* Slot Number */}
      {slotNumber && (
        <text 
          x="190" 
          y="12" 
          fontSize="11" 
          fontWeight="bold" 
          fill="#333" 
          textAnchor="middle"
        >
          SLOT {slotNumber}
        </text>
      )}
    </svg>
  );
};
// ====================== ScadaEth PANEL (2 Ports) ======================
const ScadaEth = ({ slotNumber }) => {
  return (
    <svg 
      viewBox="0 0 700 200" 
      width="420"
      height="145"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="metallic-panel" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f8f9fa" />
          <stop offset="20%" stopColor="#e9ecef" />
          <stop offset="50%" stopColor="#ced4da" />
          <stop offset="80%" stopColor="#adb5bd" />
          <stop offset="100%" stopColor="#6c757d" />
        </linearGradient>
      </defs>

      {/* Chassis */}
      <rect x="10" y="20" width="375" height="95" rx="6" fill="#ffffff" stroke="#888" strokeWidth="1.5" />


      {/* Metallic Panel */}
      <rect x="115" y="25" width="220" height="68" rx="4" fill="url(#metallic-panel)" stroke="#555" strokeWidth="1.2" />
{/* LEFT SIDE LABELS */}
<text
  x={90}
  y={50}
  fontSize="11"
  fill="#1a1a1a"
  fontFamily="Arial"
  fontWeight="bold"
  textAnchor="end"
>
  E1
</text>

<text
  x={105}
  y={65}
  fontSize="11"
  fill="#1a1a1a"
  fontFamily="Arial"
  fontWeight="bold"
  textAnchor="end"
>
  PORT 2
</text>
{/* RIGHT SIDE LABELS */}
<text
  x={350}
  y={50}
  fontSize="11"
  fill="#1a1a1a"
  fontFamily="Arial"
  fontWeight="bold"
  textAnchor="start"
>
  E1
</text>

<text
  x={340}
  y={65}
  fontSize="11"
  fill="#1a1a1a"
  fontFamily="Arial"
  fontWeight="bold"
  textAnchor="start"
>
  PORT 1
</text>
      {/* 2 Ports */}
      {[0, 1].map((port) => {
        const xBase = 145 + port * 85;   // Wider spacing for 2 ports
        return (
          <g key={`ais-port-${port}`}>
            <rect
              x={xBase}
              y="34"
              width="58"
              height="54"
              rx="5"
              ry="5"
              fill="#e9ecef"
              stroke="#6c757d"
              strokeWidth="1.4"
            />

            <rect
              x={xBase}
              y="34"
              width="58"
              height="5"
              rx="5"
              fill="#ffffff"
              opacity="0.75"
            />

            {/* Ethernet Icon with Bigger LEDs + Metallic Pins */}
            <g transform={`translate(${xBase + 29}, 61) scale(3.8)`}>
              <g transform="translate(-8,-8)">
                <path
                  d="M14 13.5v-7a0.5 0.5 0 0 0-.5-.5H12V4.5a0.5 0.5 0 0 0-.5-.5h-1v-.5A0.5 0.5 0 0 0 10 3H6a0.5 0.5 0 0 0-.5.5V4h-1a0.5 0.5 0 0 0-.5.5V6H2.5a0.5 0.5 0 0 0-.5.5v7a0.5 0.5 0 0 0 .5.5h11a0.5 0.5 0 0 0 .5-.5Z"
                  fill="#000000"
                />

                {/* LEFT LED */}
                <circle cx="2.9" cy="4.9" r="1" fill="#00ff00" stroke="#333" strokeWidth="0.2" />
                <circle cx="3" cy="2.85" r="0.25" fill="rgba(255,255,255,0.5)" />

                {/* RIGHT LED */}
                <circle cx="13.2" cy="4.9" r="1" fill="#00ff00" stroke="#333" strokeWidth="0.2" />
                <circle cx="6" cy="2.9" r="0.25" fill="rgba(255,255,255,0.5)" />

                {/* Metallic Pins */}
                {Array.from({ length: 8 }).map((_, pin) => (
                  <rect
                    key={`pin-${pin}`}
                    x={3 + pin * 1.3}
                    y="10.5"
                    width="0.95"
                    height="2.8"
                    rx="0.25"
                    fill="#e0b53d"
                    stroke="#b38b2e"
                    strokeWidth="0.2"
                  />
                ))}
              </g>
            </g>
          </g>
        );
      })}

      {/* Port Labels */}
      {["E1 AIS E1 SYNC", "E2 AIS E2 SYNC"].map((label, idx) => (
        <text 
          key={idx} 
          x={170 + idx * 85} 
          y="110" 
          fontSize="10" 
          fill="#1a1a1a" 
          fontFamily="Arial" 
          fontWeight="bold" 
          textAnchor="middle"
        >
          {label}
        </text>
      ))}

      {/* Slot Number */}
      {/* {slotNumber && (
        <text 
          x="190" 
          y="12" 
          fontSize="11" 
          fontWeight="bold" 
          fill="#333" 
          textAnchor="middle"
        >
          SLOT {slotNumber}
        </text>
      )} */}
    </svg>
  );
};
// ====================== E&M INTERFACE PANEL ======================
const EMInterfacePanel = ({ slotNumber }) => {
  return (
    <svg 
      viewBox="0 0 700 200" 
      width="420"
      height="145"
      xmlns="http://www.w3.org/2000/svg"
    >
   
<defs>
        {/* === ADD THESE GRADIENTS & FILTER (Required for D-SUB) === */}
        <linearGradient id="chassisGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#d2d7db" />
          <stop offset="30%" stopColor="#c2c7cc" />
          <stop offset="70%" stopColor="#b2b7bc" />
          <stop offset="100%" stopColor="#9da2a7" />
        </linearGradient>

        <linearGradient id="cutoutShadow" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#444" stopOpacity="0.8" />
          <stop offset="15%" stopColor="#222" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0.2" />
        </linearGradient>

        <linearGradient id="metalGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#8c9296" />
          <stop offset="15%" stopColor="#e1e5e8" />
          <stop offset="50%" stopColor="#b0b5b9" />
          <stop offset="85%" stopColor="#f0f4f7" />
          <stop offset="100%" stopColor="#7a8084" />
        </linearGradient>

        <linearGradient id="housingGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#151515" />
          <stop offset="100%" stopColor="#333333" />
        </linearGradient>

        <radialGradient id="screwGrad" cx="40%" cy="40%" r="50%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="45%" stopColor="#8c9296" />
          <stop offset="80%" stopColor="#4a4f52" />
          <stop offset="100%" stopColor="#222222" />
        </radialGradient>

        <filter id="dropShadow" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="2" dy="2" stdDeviation="2" floodOpacity="0.4" />
        </filter>
      </defs>
      
      <rect 
        x="10" 
        y="20" 
        width="375" 
        height="95" 
        rx="6" 
        fill="#ffffff" 
        stroke="#888" 
        strokeWidth="1.5" 
      />

      {/* Left Side Label Area (Optional) */}
      {/* <text
        x="62"
        y="68"
        fontSize="13"
        fill="#1a1a1a"
        fontFamily="Arial"
        fontWeight="bold"
        textAnchor="middle"
      >
        E & M
      </text> */}
 {/* ==================== YOUR D-SUB CONTENT (Scaled) ==================== */}
      <g transform="scale(0.50 0.44) translate(5, 25)">   {/* ← Adjust these values if needed */}

        {/* --- MAIN INTERFACE CUTOUT --- */}
        <rect x="210" y="38" width="540" height="140" fill="#282b2d" rx="4" />
        <rect x="210" y="38" width="540" height="140" fill="url(#cutoutShadow)" rx="4" pointerEvents="none" />
        <rect x="210" y="38" width="540" height="140" fill="none" stroke="#fff" strokeWidth="1" opacity="0.15" rx="4" />

        {/* --- METALLIC D-SUB BRACKET --- */}
        <g transform="translate(220, 48)">
          <rect width="520" height="120" fill="url(#metalGrad)" rx="6" />
          <rect width="520" height="120" fill="none" stroke="#ffffff" strokeWidth="1.5" opacity="0.6" rx="6" />

          {/* Screws */}
          <circle cx="25" cy="60" r="10" fill="#333" />
          <circle cx="25" cy="60" r="7" fill="url(#screwGrad)" />
          <circle cx="25" cy="60" r="3" fill="#1a1a1a" />

          <circle cx="495" cy="60" r="10" fill="#333" />
          <circle cx="495" cy="60" r="7" fill="url(#screwGrad)" />
          <circle cx="495" cy="60" r="3" fill="#1a1a1a" />

          {/* Locking Ears */}
          <path d="M 50,30 L 65,30 L 65,42 L 58,42 L 58,78 L 65,78 L 65,90 L 50,90 Z" fill="url(#metalGrad)" stroke="#666" strokeWidth="1" filter="url(#dropShadow)" />
          <line x1="58" y1="42" x2="58" y2="78" stroke="#fff" strokeWidth="1" opacity="0.5" />

          <path d="M 470,30 L 455,30 L 455,42 L 462,42 L 462,78 L 455,78 L 455,90 L 470,90 Z" fill="url(#metalGrad)" stroke="#666" strokeWidth="1" filter="url(#dropShadow)" />
          <line x1="462" y1="42" x2="462" y2="78" stroke="#fff" strokeWidth="1" opacity="0.5" />

          {/* D-SUB Housing */}
          <polygon points="90,25 430,25 410,95 110,95" fill="#444" stroke="#666" strokeWidth="2" />
          <polygon points="92,27 428,27 408,93 112,93" fill="url(#metalGrad)" />
          <polygon points="98,32 422,32 404,88 116,88" fill="url(#housingGrad)" stroke="#111" strokeWidth="2" />

          {/* Pins Top Row */}
          <g fill="#ffdf7a" stroke="#b58900" strokeWidth="0.5">
            {Array.from({ length: 25 }).map((_, i) => {
              const x = 115 + i * 12.1;
              return <circle key={`top-${i}`} cx={x} cy={46} r="2.5" />;
            })}
          </g>

          {/* Pins Bottom Row */}
          <g fill="#ffdf7a" stroke="#b58900" strokeWidth="0.5">
            {Array.from({ length: 25 }).map((_, i) => {
              const x = 123 + i * 11.8;
              return <circle key={`bot-${i}`} cx={x} cy={74} r="2.5" />;
            })}
          </g>
        </g>

        {/* Card Branding Text */}
        <text 
          x="292" 
          y="222" 
          fontSize="26" 
          fontWeight="bold" 
          fill="#1a2229" 
          letterSpacing="0.5"
        >
          Teamlink E & M Interface Card
        </text>
      </g>

      {/* Slot Number */}
      {/* {slotNumber && (
        <text 
          x="380" 
          y="22" 
          fontSize="11" 
          fontWeight="bold" 
          fill="#333" 
          textAnchor="end"
        >
          SLOT {slotNumber}
        </text>
      )} */}
    </svg>
  );
};

// ====================== SPR SLOT (Top Special Slot) ======================
const SprSlot = ({ width = 1050 }) => {
  const centerX = width / 2;
  return (
    <svg width={width} height="80" viewBox={`0 0 ${width} 125`} xmlns="http://www.w3.org/2000/svg">
      {/* Main Chassis */}
      <rect 
        x="10" 
        y="12" 
        width={width - 20} 
        height="98" 
        rx="6" 
        fill="#ffffff" 
        stroke="#666" 
        strokeWidth="3" 
      />

      {/* Left Side: LED Indicators */}
      <g transform="translate(35, 28)">
        {/* PWR LED */}
        <g transform="translate(30, 45)">
          <SVGLED isOn={true} size={16} color="green" />
        </g>
        <text x="40" y="72" fontSize="10" fontWeight="bold" fill="#333" textAnchor="middle">PWR</text>

      {/* OPT/E1 LEDs Header */}
       <text 
         x="129" y="5" fontSize="10" fontWeight="bold" fill="#333" textAnchor="middle"
          >
          OPT/E1 LEDS
          </text>

      {/* Left Arrow → pointing to LED 5 */}
        <text 
         x="95" y="5" fontSize="14" fill="#333" textAnchor="middle"
         >
          ←
         </text>

{/* Right Arrow → pointing to LED 8 */}
        <text 
         x="165" y="5" fontSize="14" fill="#333" textAnchor="middle"
           >
             →
           </text>
        {Array.from({ length: 8 }).map((_, i) => {
          const row = i < 4 ? 0 : 1;
          const col = i % 4;
          const xPos = 85 + col * 29;     // ← Defined here
          const yPos = 22 + row * 22;     // ← Defined here
          return (
             <g key={i} transform={`translate(${xPos}, ${yPos})`}>
              <SVGLED 
                isOn={true} 
                size={16} 
                color={i % 3 === 0 ? "red" : "green"} 
              />
              <text 
                x= "6"
                 y={row === 0 ? -5 : 28}
                fontSize="9" 
                fill="#333" 
                fontWeight="bold"
                textAnchor="middle"
              >
              {row === 0 ? i + 5 : i - 3}
              </text>
            </g>
          );
        })}

        {/* SPR LEDs */}
 <g transform="translate(200, 22)">
          <SVGLED isOn={true} size={16} color="green" />
        </g>        
        <text x="207" y="18" fontSize="9" fill="#333" fontWeight="bold" textAnchor="middle">SPR2</text>

<g transform="translate(200, 44)">
          <SVGLED isOn={true} size={16} color="green" />
        </g>
         <text x="207" y="73" fontSize="9" fontWeight="bold" fill="#333" textAnchor="middle">SPR1</text>
      </g>

      {/* Right Side: Port Blocks */}
      <g transform={`translate(${width - 480}, 30)`}>   {/* Auto-adjusts with width */}
        {/* Block 1 */}
        <rect x="0" y="0" width="225" height="42" rx="3" fill="#4a7c44" />
        <rect x="6" y="6" width="213" height="30" rx="2" fill="#2d4d29" />

        {/* Block 2 */}
        <rect x="235" y="0" width="225" height="42" rx="3" fill="#4a7c44" />
        <rect x="241" y="6" width="213" height="30" rx="2" fill="#2d4d29" />

        {/* Labels */}
        <g fontSize="9.5" fontWeight="bold" fill="#333">
          <text x="15" y="58">OPT1A</text>
          <text x="55" y="58">OPT1B</text>
          <text x="95" y="58">OPT2A</text>
          <text x="135" y="58">OPT2B</text>
          <text x="180" y="58">E1(1)</text>

          <text x="250" y="58">E1(2)</text>
          <text x="290" y="58">E1(3)</text>
          <text x="330" y="58">E1(4)</text>
          <text x="370" y="58">SPR1</text>
          <text x="410" y="58">SPR2</text>
        </g>
      </g>
    </svg>
  );
};
// ====================== POE SLOT ======================
const POESlot = ({ width = 1050, poeLinkStatus = {} }) => {
   const isPortActive = (portNum) => {
    return poeLinkStatus[`EthPort${portNum}Link`] === 1;
  };
  
  return (
    <svg width={width} height="80" viewBox={`0 0 ${width} 125`} xmlns="http://www.w3.org/2000/svg">
      {/* Main Chassis */}
      <rect 
        x="10" 
        y="12" 
        width={width - 20} 
        height="98" 
        rx="6" 
        fill="#ffffff" 
        stroke="#666" 
        strokeWidth="3" 
      />
      <g transform="translate(35, 28)">
        {/* PWR LED */}
        <g transform="translate(30, 45)">
          <SVGLED isOn={true} size={16} color="green" />
        </g>
        <text x="40" y="72" fontSize="10" fontWeight="bold" fill="#333" textAnchor="middle">PWR</text>
</g>
{/* Metallic Panel */}
      <rect x="100" y="20" width="260" height="68" rx="4" fill="url(#metallic-panel)" stroke="#555" strokeWidth="1.2" />

      {/* 4 Ports - Centered */}
      {[0, 1, 2 , 3].map((port) => {
        // Dynamically calculate position so ports stay centered
        const totalPortsWidth = 3 * 58 + 2 * 40; // ports + gaps
        const startX = (width - totalPortsWidth) / 2 - 285;
        const xBase = startX + port * (48 + 10);
         const yOffset = -15; 
        return (
          <g key={`poe-port-${port}`}>
            {/* Metallic Panel */}
            <rect
              x={xBase}
              y={38 + yOffset}
              width="58"
              height="54"
              rx="5"
              ry="5"
              fill="#e9ecef"
              stroke="#6c757d"
              strokeWidth="1.4"
            />

            <rect
              x={xBase}
               y={38 + yOffset}
              width="58"
              height="5"
              rx="5"
              fill="#ffffff"
              opacity="0.75"
            />

            {/* Ethernet Icon with LEDs + Pins (Same as SPDEth) */}
            <g transform={`translate(${xBase + 29}, ${65 + yOffset}) scale(3.8)`}>
              <g transform="translate(-8,-8)">
                <path
                  d="M14 13.5v-7a0.5 0.5 0 0 0-.5-.5H12V4.5a0.5 0.5 0 0 0-.5-.5h-1v-.5A0.5 0.5 0 0 0 10 3H6a0.5 0.5 0 0 0-.5.5V4h-1a0.5 0.5 0 0 0-.5.5V6H2.5a0.5 0.5 0 0 0-.5.5v7a0.5 0.5 0 0 0 .5.5h11a0.5 0.5 0 0 0 .5-.5Z"
                  fill="#000000"
                />

               {/* LEFT LED */}
<circle 
  cx="2.9" cy="4.9" r="1" 
  fill={isPortActive(port + 1) ? "#00ff00" : "#C0C0C0"} 
  stroke="#333" strokeWidth="0.2" 
/>
<circle 
  cx="3" cy="2.85" r="0.25" 
  fill={isPortActive(port + 1) ? "rgba(255,255,255,0.5)" : "transparent"} 
/>

{/* RIGHT LED */}
<circle 
  cx="13.2" cy="4.9" r="1" 
  fill={isPortActive(port + 1) ? "#00ff00" : "#C0C0C0"} 
  stroke="#333" strokeWidth="0.2" 
/>
<circle 
  cx="6" cy="2.9" r="0.25" 
  fill={isPortActive(port + 1) ? "rgba(255,255,255,0.5)" : "transparent"} 
/>

                {/* Metallic Pins */}
                {Array.from({ length: 8 }).map((_, pin) => (
                  <rect
                    key={`pin-${pin}`}
                    x={3 + pin * 1.3}
                    y="10.5"
                    width="0.95"
                    height="2.8"
                    rx="0.25"
                    fill="#e0b53d"
                    stroke="#b38b2e"
                    strokeWidth="0.2"
                  />
                ))}
                
              </g>
            </g>
          </g>
        );
      })}

      {/* Port Labels - Also centered */}
      {["POE", "1", "LNK POE", "2","LNK POE", " 3","LNK POE", "4","LNK"].map((label, idx) => {
        const totalPortsWidth = 4 * 58 + 2 * 40;
        const startX = (width - totalPortsWidth) / 2 - 265;
        const xLabel = startX + idx * (58 + -30) + 10;
        return (
          <text 
            key={idx} 
            x={xLabel} 
            y="105" 
            fontSize="9" 
            fill="#1a1a1a" 
            fontFamily="Arial" 
            fontWeight="bold" 
            textAnchor="middle"
          >
            {label}
          </text>
        );
      })}

      {/* Metallic Panel */}
      <rect x="370" y="20" width="260" height="68" rx="4" fill="url(#metallic-panel)" stroke="#555" strokeWidth="1.2" />

       {/* ==================== SECOND GROUP (Ports 5-8) ==================== */}
      {[0, 1, 2, 3].map((port) => {
        const xBase = 383 + port * 60;   // Second group - placed to the right
       const yOffset = -15; 
        return (
          <g key={`poe2-${port}`}>
            <rect
              x={xBase} y={38 + yOffset}
              width="58" height="54" rx="5" ry="5"
              fill="#e9ecef" stroke="#6c757d" strokeWidth="1.4"
            />
            <rect x={xBase} y={38 + yOffset} width="58" height="5" rx="5" fill="#ffffff" opacity="0.75" />

            <g transform={`translate(${xBase + 29}, ${65 + yOffset}) scale(3.8)`}>
              <g transform="translate(-8,-8)">
                <path d="M14 13.5v-7a0.5 0.5 0 0 0-.5-.5H12V4.5a0.5 0.5 0 0 0-.5-.5h-1v-.5A0.5 0.5 0 0 0 10 3H6a0.5 0.5 0 0 0-.5.5V4h-1a0.5 0.5 0 0 0-.5.5V6H2.5a0.5 0.5 0 0 0-.5.5v7a0.5 0.5 0 0 0 .5.5h11a0.5 0.5 0 0 0 .5-.5Z" fill="#000000"/>
   <circle 
  cx="2.9" cy="4.9" r="1" 
  fill={isPortActive(port + 5) ? "#00ff00" : "#C0C0C0"} 
  stroke="#333" strokeWidth="0.2"
/>
<circle 
  cx="13.2" cy="4.9" r="1" 
  fill={isPortActive(port + 5) ? "#00ff00" : "#C0C0C0"} 
  stroke="#333" strokeWidth="0.2"
/>
                {Array.from({ length: 8 }).map((_, pin) => (
                  <rect key={pin} x={3 + pin * 1.3} y="10.5" width="0.95" height="2.8" rx="0.25" fill="#e0b53d" stroke="#b38b2e" strokeWidth="0.2"/>
                ))}
              </g>
            </g>
          </g>
        );
      })}
      {/* Port Labels - Also centered */}
      {["POE", "5", "LNK POE", "6","LNK POE", " 7","LNK POE", "8","LNK"].map((label, idx) => {
        const totalPortsWidth = 4 * 58 + 2 * 40;
        const startX = (width - totalPortsWidth) / 2 - -87;
         const xLabel = 383 + idx * (58 - 29); 
        return (
          <text 
            key={idx} 
            x={xLabel} 
            y="105" 
            fontSize="9" 
            fill="#1a1a1a" 
            fontFamily="Arial" 
            fontWeight="bold" 
            textAnchor="middle"
          >
            {label}
          </text>
        );
      })}
     {/* ==================== OPTICAL PORTS (After Second Group) ==================== */}
      <g transform="translate(780, 25)">   {/* Adjust X position as needed */}
        <OpticalPort />
          <text
    x="75"
    y="75"   // adjust based on your port height
    fill="#333"
    fontSize="12"
    fontFamily="Arial" 
    fontWeight="bold"
    textAnchor="middle"
  >
    Optical
  </text>
      </g>
    </svg>

  );
};
// ====================== E1 SLOT (4 Console Ports + 4 Optical Ports) ======================
const E1Slot = ({ width = 1050, opticalStatus, e1PortStatus }) => {
  const isE1Active = (portNum) => {
    return e1PortStatus[`e1Port${portNum}Link`] === 0;   // 0 = Active (Green)
  };
  return (
    <svg width={width} height="80" viewBox={`0 0 ${width} 125`} xmlns="http://www.w3.org/2000/svg">
      {/* Main Chassis - Same as POESlot */}
      <rect 
        x="10" 
        y="12" 
        width={width - 20} 
        height="105" 
        rx="6" 
        fill="#ffffff" 
        stroke="#666" 
        strokeWidth="3" 
      />
      <g transform="translate(35, 32)">
        <SVGLED isOn={true} size={16} color="green" />   {/* Assuming PWR is always on or pass as prop */}
        <text x="8" y="-6" fontSize="10" fontWeight="bold" fill="#333" textAnchor="middle">PWR</text>
      </g>
       {/* ==================== NEW LED SECTION (Left of Console Ports) ==================== */}
      <g transform="translate(85, 32)">   {/* ← Adjust X position if needed */}

        {/* Column 1 */}
        {/* Top LED - Labeled "1" on top */}
        <g transform="translate(0, 0)">
          <SVGLED isOn={opticalStatus?.OPT1B_LOS === 0} size={16} color="green" />
          <text x="-18" y="9" fontSize="9" fontWeight="bold" fill="#333" textAnchor="middle">B</text>
          <text x="8" y="-6" fontSize="9" fontWeight="bold" fill="#333" textAnchor="middle">1</text>
        </g>

        {/* Bottom LED - Labeled "A" → OPT1A_LOS */}
        <g transform="translate(0, 28)">
          <SVGLED isOn={opticalStatus?.OPT1A_LOS === 0} size={16} color="green" />
          <text x="-18" y="9" fontSize="9" fontWeight="bold" fill="#333" textAnchor="middle">A</text>
          <text x="5" y="30" fontSize="8.5" fontWeight="bold" fill="#333" textAnchor="middle">OPTICAL</text>
        </g>

        {/* Column 2 */}
        {/* Top LED - Labeled "2" → OPT2B_LOS */}
        <g transform="translate(26, 0)">
          <SVGLED isOn={opticalStatus?.OPT2B_LOS === 0} size={16} color="green" />
          <text x="8" y="-6" fontSize="9" fontWeight="bold" fill="#333" textAnchor="middle">2</text>
        </g>

        {/* Bottom LED - Labeled "LINK" → OPT2A_LOS */}
        <g transform="translate(26, 28)">
          <SVGLED isOn={opticalStatus?.OPT2A_LOS === 0} size={16} color="green" />
          <text x="12" y="30" fontSize="8.5" fontWeight="bold" fill="#333" textAnchor="middle">LINK</text>
        </g>

      </g>
{/* Metallic Panel */}
      <rect x="140" y="20" width="260" height="68" rx="4" fill="url(#metallic-panel)" stroke="#555" strokeWidth="1.2" />
    {[0, 1, 2, 3].map((port) => {
        const xBase = 152 + port * 60;
        const yOffset = -15; 
    const ledOrder = [1, 5, 2, 6, 3, 7, 4, 8];

        return (
          <g key={`e1-console-${port}`}>
            <rect
              x={xBase} y={38 + yOffset}
              width="58" height="54" rx="5" ry="5"
              fill="#e9ecef" stroke="#6c757d" strokeWidth="1.4"
            />
            <rect 
              x={xBase} y={38 + yOffset} 
              width="58" height="5" rx="5" 
              fill="#ffffff" opacity="0.75"
            />

            {/* Ethernet Icon with Dynamic LEDs */}
            <g transform={`translate(${xBase + 29}, ${65 + yOffset}) scale(3.8)`}>
              <g transform="translate(-8,-8)">
                <path 
                  d="M14 13.5v-7a0.5 0.5 0 0 0-.5-.5H12V4.5a0.5 0.5 0 0 0-.5-.5h-1v-.5A0.5 0.5 0 0 0 10 3H6a0.5 0.5 0 0 0-.5.5V4h-1a0.5 0.5 0 0 0-.5.5V6H2.5a0.5 0.5 0 0 0-.5.5v7a0.5 0.5 0 0 0 .5.5h11a0.5 0.5 0 0 0 .5-.5Z" 
                  fill="#000000"
                />

                {/* LEFT LED - Dynamic */}
               <circle 
              cx="2.9" cy="4.9" r="1" 
              fill={isE1Active(ledOrder[port * 2]) ? "#00ff00" : "#C0C0C0"} 
              stroke="#333" strokeWidth="0.2"
            />
                 <circle 
              cx="3" cy="2.85" r="0.25" 
              fill={isE1Active(ledOrder[port * 2]) ? "rgba(255,255,255,0.5)" : "transparent"} 
            />

                {/* RIGHT LED - Dynamic */}
               <circle 
              cx="13.2" cy="4.9" r="1" 
              fill={isE1Active(ledOrder[port * 2 + 1]) ? "#00ff00" : "#C0C0C0"} 
              stroke="#333" strokeWidth="0.2"
            />
            <circle 
              cx="6" cy="2.9" r="0.25" 
              fill={isE1Active(ledOrder[port * 2 + 1]) ? "rgba(255,255,255,0.5)" : "transparent"} 
            />
                {Array.from({ length: 8 }).map((_, pin) => (
                  <rect key={pin} x={3 + pin * 1.3} y="10.5" width="0.95" height="2.8" rx="0.25" fill="#e0b53d" stroke="#b38b2e" strokeWidth="0.2"/>
                ))}
              </g>
            </g>

{["E1-1", "E1-5", "E1-2", "E1-6", "E1-3", "E1-7", "E1-4", "E1-8"].map((label, idx) => {
        const totalPortsWidth = 4 * 58 + 2 * 40;
        const startX = (width - totalPortsWidth) / 2 - 255;
        const xLabel = startX + idx * (58 + -25) + 43;
        return (
          <text 
            key={idx} 
            x={xLabel} 
            y="105" 
            fontSize="9" 
            fill="#1a1a1a" 
            fontFamily="Arial" 
            fontWeight="bold" 
            textAnchor="middle"
          >
            {label}
          </text>
        );
      })}
                      </g>
        );
      })}

           {/* ==================== 4 OPTICAL PORTS (After Console Ports) ==================== */}
     {[0, 1, 2, 3].map((port) => {
        const xBase = 510 + port * 95;
        
        let label = "";
        let portId = '';
        let statusKey = '';   // default

       if (port === 0) {
    label = "Optical 1A";
    portId = "optical1";
    statusKey = "OPT1A_LOS";
  } 
  else if (port === 1) {
    label = "Optical 1B";
    portId = "optical2";
    statusKey = "OPT1B_LOS";
  } 
  else if (port === 2) {
    label = "Optical 2A";
    portId = "optical1";
    statusKey = "OPT2A_LOS";
  } 
  else if (port === 3) {
    label = "Optical 2B";
    portId = "optical2";
    statusKey = "OPT2B_LOS";
  }


        return (
          <g key={`optical-${port}`} transform={`translate(${xBase}, 28)`}>
            <OpticalPort 
              portId={portId} 
              opticalStatus={opticalStatus}     // ← Must pass this
              statusKey={statusKey} 
            />
            <text
              x="75"
              y="75"
              fill="#333"
              fontSize="11.5"
              fontFamily="Arial" 
              fontWeight="bold"
              textAnchor="middle"
            >
              {label}
            </text>
          </g>
        );
      })}
      
    </svg>
  );
};

// ====================== CNTRL SLOT ======================
const CNTRLSlot = ({
  width = 1050,
  opticalStatus = {},
  em4QuadStatus = { slot1: [], slot2: [], slot3: [] }
}) => {

  const topLabels = [
    "LOS", "LOF", "LE", "BER",
    "LOS", "LOF", "LE", "BER",
    "QS1", "2", "3", "4",
    "1", "2", "3", "4",
    "1", "2", "3", "4"
  ];


  // ==================== OPTICAL LOGIC ====================

  const getOidKey = (baseType, isTop, index) => {
    const side = isTop ? "B" : "A";
    const group = index < 4 ? "1" : "2";

    return `OPT${group}${side}_${baseType}`;
  };


 // ==================== OPTICAL LOGIC ====================
const getLedColor = (value, type = "LOS") => {
  if (value === null || value === undefined) {
    return "#333333";
  }

  if (type === "LOS") {
    // LOS: 0 = Neutral, 1 = Red
    return value === 0 ? "#333333" : "#ff0000";
  } 
  else {
    // LOF, LE, BER: 0 = Neutral, 1 = Red
    return value === 0 ? "#333333" : "#ff0000";
  }
};


 
// ==================== EM4QUAD SLOT LOGIC ====================
  const getEMLedColor = (slotNum, ledIndex, isStatusRow) => {
    const slotKey = `slot${slotNum}`;
    const slotData = em4QuadStatus[slotKey] || {};

    const value = isStatusRow 
      ? slotData.status?.[ledIndex]     // ← Quad STATUS (Top Row)
      : slotData.mode?.[ledIndex];      // ← Quad HEALTH / MODE (Bottom Row)

    // console.log(`Slot ${slotNum} ${isStatusRow ? 'STATUS' : 'MODE'} LED${ledIndex} = ${value}`);

    return value === 1 ? "#00ff00" : "#333333";
  };

  // ==================== SVG COLOR CONVERTER ====================

const getSVGColor = (ledColor) => {
  if (ledColor === "#00ff00") return "green";
  if (ledColor === "#ff0000") return "red";
  return "neutral";   // This must return "neutral" for dark
};

  return (

 <svg width={width} height="80" viewBox={`0 0 ${width} 125`} xmlns="http://www.w3.org/2000/svg">
      {/* DEVICE BODY */}
      <rect x="10" y="12" width={width - 20} height="98" rx="6" fill="#ffffff" stroke="#666" strokeWidth="3" />

      {/* PWR LED */}
      <g transform="translate(65,75)">
        <SVGLED isOn={true} size={16} color="green" />
      </g>
      <text x="72" y="102" fontSize="10" fontWeight="bold" fill="#333" textAnchor="middle">PWR</text>



      <g transform="translate(100,16)">



        {/* ================= TOP ROW ================= */}

        {Array.from({ length: 20 }).map((_, i) => {

          const xPos = 5 + i * 24.5;
          const label = topLabels[i];
          let ledColor = "#333333";

          // ---------- OPTICAL LEDS ----------
          if (i < 8) {

            ledColor = getLedColor(
              opticalStatus[getOidKey(label, true, i)],
              label
            );

          }

          // ---------- QUAD STATUS (Top Row) ----------
          else if (i >= 8 && i <= 11) {        // Slot 1, Ports 1-4
            ledColor = getEMLedColor(1, i - 8, true);
          } 
          else if (i >= 13 && i <= 16) {       // Slot 2
            ledColor = getEMLedColor(2, i - 13, true);
          } 
          else if (i >= 17 && i <= 19) {       // Slot 3
            ledColor = getEMLedColor(3, i - 17, true);
          }

          return (
            <g key={`top-${i}`} transform={`translate(${xPos},25)`}>
              <SVGLED isOn={true} size={16} color={getSVGColor(ledColor)} />
              <text x="7.5" y="-5" fontSize="8" fill="#222" fontWeight="bold" textAnchor="middle">
                {label}
              </text>
            </g>
          );
        })}

        {/* ================= BOTTOM ROW ================= */}
        {Array.from({ length: 20 }).map((_, i) => {
          const xPos = 5 + i * 24.5;
          let ledColor = "#333333";

          // Optical LEDs (Bottom) - UNCHANGED
          if (i < 8) {
            ledColor = getLedColor(opticalStatus[getOidKey(topLabels[i], false, i)], topLabels[i]);
          }
          // ---------- QUAD HEALTH (Bottom Row) - Uses Mode ----------
          else if (i >= 8 && i <= 11) {
            ledColor = getEMLedColor(1, i - 8, false);
          } 
          else if (i >= 13 && i <= 16) {
            ledColor = getEMLedColor(2, i - 13, false);
          } 
          else if (i >= 17 && i <= 19) {
            ledColor = getEMLedColor(3, i - 17, false);
          }

          return (

            <g
              key={`bottom-${i}`}
              transform={`translate(${xPos},50)`}
            >

              <SVGLED
                isOn={true}
                size={16}
                color={getSVGColor(ledColor)}
              />

            </g>

          );

        })}





        {/* ================= GROUP LABELS ================= */}

        {[
          { label: "OPTICAL 1", start: 0 },
          { label: "OPTICAL 2", start: 4 },
          { label: "SLOT 1", start: 8 },
          { label: "SLOT 2", start: 12 },
          { label: "SLOT 3", start: 16 }

        ].map((group, idx) => {


          const leftX = 5 + group.start * 24.5;

          const rightX = 5 + (group.start + 3) * 24.5 + 15;

          const centerX = (leftX + rightX) / 2;



          return (

            <g key={`group-${idx}`}>

              <line
                x1={leftX + 7}
                y1="69"
                x2={leftX + 7}
                y2="73"
                stroke="#555"
                strokeWidth="1.2"
              />


              <line
                x1={leftX + 7}
                y1="73"
                x2={rightX - 5}
                y2="73"
                stroke="#555"
                strokeWidth="1.2"
              />


              <line
                x1={rightX - 5}
                y1="73"
                x2={rightX - 5}
                y2="69"
                stroke="#555"
                strokeWidth="1.2"
              />


              <text
                x={centerX + 7}
                y="83"
                textAnchor="middle"
                fontSize="8.5"
                fill="#333"
                fontWeight="bold"
              >
                {group.label}
              </text>

            </g>

          );

        })}


      </g>
      {/* ================= QUAD STATUS & QUAD HEALTH LABELS ================= */}

      {/* Quad Status - Top Row Right Side */}
      <text
        x="590"
        y="52"
        fontSize="9.5"
        fontWeight="bold"
        fill="#333"
        textAnchor="start"
      >
        QUAD STATUS
      </text>

      {/* Quad Health - Bottom Row Right Side */}
      <text
        x="590"
        y="79"
        fontSize="9.5"
        fontWeight="bold"
        fill="#333"
        textAnchor="start"
      >
        QUAD HEALTH
      </text>
    </svg>

  );

};

// ====================== DYNAMIC RACK SLOT ======================
const RackSlot = ({ type, slotNumber }) => {
  if (type === 'NoCard') {
    return (
      <svg viewBox="0 0 700 200" width="420" height="145" xmlns="http://www.w3.org/2000/svg">
        <rect x="10" y="20" width="375" height="95" rx="6" fill="#f0e6e6" stroke="#666" strokeWidth="2" />
        <text x="200" y="75" fontSize="18" fill="#555" fontWeight="bold" textAnchor="middle">
          NO CARD
        </text>
      </svg>
    );
  }

  switch (type) {
    case "EM4Quad":      return <EM4Quad />;
    case "FXO4FXSPanel": return <FXO4FXSPanel slotNumber={slotNumber} />;
    case "ScadaEth":     return <ScadaEth slotNumber={slotNumber} />;
    case "SPDEth":       return <EthPanel slotNumber={slotNumber} />;
    case "EMInterface":  return <EMInterfacePanel slotNumber={slotNumber} />;
    case "FXO":          return <FXOPanel slotNumber={slotNumber} />;
    case "FXS":          return <FXSPanel slotNumber={slotNumber} />;
    case "RS232":        return <RS232Panel slotNumber={slotNumber} />;
    // default:             return <EM4Quad />;   // fallback
  }
};
// ====================== SINGLE RACK ======================
const Rack = ({
  powerSupplyStatuses,
  masterLedStatus = 0,
  slaveLedStatus = 0,
   slotTypes, 
  opticalStatus = {},  // ← Add this
  em4QuadStatus = {},
   poeLinkStatus = {} ,
   e1PortStatus = {} 
}) => {
  const rackInnerWidth = 1480;   // ← Increase this for more width
  const rackInnerHeight = 300;   // ← Keep or decrease height

  // Important: Make SVG width bigger than inner content + padding
  const totalSvgWidth = rackInnerWidth + 100;   // Extra space for rails + margin

  // === ADD THESE NEW CONSTANTS ===
  const emStartX = 255;
  const emStartY = 18;
  const emPanelWidth = 330;
  const emPanelHeight = 112;
  const emGapX = 5;
  const emGapY = 2;                 // Very tight vertical gap

  return (
    <svg 
      width={totalSvgWidth} 
      height="460" 
      viewBox={`0 0 ${totalSvgWidth} 460`} 
      xmlns="http://www.w3.org/2000/svg"
    >
      <g transform="translate(30, 40)">
        {/* Rack Title */}
        <text
          x={totalSvgWidth / 2 - 30} 
          y="32"
          fontFamily="monospace" 
          fontSize="26" 
          fontWeight="bold"
          fill="#333333" 
          textAnchor="middle"
        >
          TANSY RACK
        </text>

        <g transform="translate(0, 50)">
          {/* Main Rack Body */}
          <rect
            x="20" y="10"
            width={rackInnerWidth} 
            height={rackInnerHeight}
            fill="#f5f5f5"
            stroke="#000"
            strokeWidth="2"
          />

          {/* Left Rail */}
          <rect
            x="20" y="10"
            width="20" height={rackInnerHeight}
            fill="#e0e0e0"
            stroke="#000"
            strokeWidth="1"
          />
          <PatternGrid x="20" y="10" width="20" height={rackInnerHeight} />

          {/* Right Rail */}
          <rect
            x={20 + rackInnerWidth - 20}
            y="10"
            width="20" 
            height={rackInnerHeight}
            fill="#e0e0e0"
            stroke="#000"
            strokeWidth="1"
          />
          <PatternGrid 
             x={20 + rackInnerWidth - 20}  
            y="10" 
            width="20" 
            height={rackInnerHeight} 
          />

          {/* Mounting Dots */}
          {[45, 105, 165, 225, 285].map((cy, i) => (
            <React.Fragment key={i}>
              <circle cx="30" cy={cy} r="5" fill="#000" />
              <circle cx={20 + rackInnerWidth - 10} cy={cy} r="5" fill="#000" />
            </React.Fragment>
          ))}

          {/* Inner Frame of the powersupplies */}
          <rect
            x="50" y="15"
            width="180" 
            height={rackInnerHeight - 10}
            fill="none"
            stroke="#000"
            strokeWidth="1"
            rx="4"
          />

          {/* Power Supply Panels */}
          <PowerSupplyPanel x="55" y="22" size="medium" id="PS1" powerSupplyStatuses={powerSupplyStatuses} />
          <PowerSupplyPanel x="55" y="165" size="medium" id="PS2" powerSupplyStatuses={powerSupplyStatuses} masterLedStatus={masterLedStatus} slaveLedStatus={slaveLedStatus} />
          {/* <PowerSupplyPanel x="55" y="215" size="medium" id="PS3" powerSupplyStatuses={powerSupplyStatuses} /> */}

{/* ==================== LEFT COLUMN - MIXED CARDS ==================== */}
{/* LEFT COLUMN - DYNAMIC */}
{Array.from({ length: 4 }).map((_, row) => {
  const slotNumber = row + 1;
  const x = 255;
  const y = -5 + row * 75;

  return (
    <g key={`left-${row}`} transform={`translate(${x}, ${y}) `}>
      <RackSlot type={slotTypes[`slot${slotNumber}`]} slotNumber={slotNumber} />
    </g>
  );
})}

{/* ==================== RIGHT COLUMN - FXO CARDS ==================== */}
{/* ==================== RIGHT COLUMN - MIXED CARDS ==================== */}
{/* RIGHT COLUMN - DYNAMIC */}
{Array.from({ length: 4 }).map((_, row) => {
  const slotNumber = row + 5;           // 5,6,7,8
  const x = 520;
  const y = -5 + row * 75;

  return (
    <g key={`right-${row}`} transform={`translate(${x}, ${y}) `}>
      <RackSlot type={slotTypes[`slot${slotNumber}`]} slotNumber={slotNumber} />
    </g>
  );
})}
{/* ==================== SPR SLOT - TOP SPECIAL SLOT ==================== */}
          <g transform="translate(590, 9)">   {/* ← Adjust X position if needed */}
            <SprSlot />
          </g>

  </g>
  {/* ==================== POE SLOT - Below SPR ==================== */}
<g transform="translate(590, 130)">   {/* Adjust Y position if needed */}
  <POESlot poeLinkStatus={poeLinkStatus}/>
</g>
{/* ==================== E1 SLOT - Below POE ==================== */}
<g transform="translate(590, 203)">   {/* Adjust Y if needed */}
  <E1Slot  opticalStatus={opticalStatus}  e1PortStatus={e1PortStatus} />
</g>
{/* ==================== NEW CNTRL SLOT - Below E1 ==================== */}
<g transform="translate(590, 280)">   
  <CNTRLSlot opticalStatus={opticalStatus}  em4QuadStatus={em4QuadStatus} />
</g>
      </g>
      
    </svg>
  );
};

// ====================== MAIN COMPONENT ======================
function TansyfrontPanel({ userName }) {
  const [nodeData, setNodeData] = useState(null);
  const [powerSupplyStatuses, setPowerSupplyStatuses] = useState({ PS1Status: 1, PS2Status: 1 });
  const [masterLedStatus, setMasterLedStatus] = useState(1);
  const [slaveLedStatus, setSlaveLedStatus] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isTooltipVisible, setIsTooltipVisible] = useState(false);
    const [isAutoRefreshEnabled, setIsAutoRefreshEnabled] = useState(true);
  const [countdown, setCountdown] = useState(null);
  const [refreshMessage, setRefreshMessage] = useState('');
  const [showRefreshMessage, setShowRefreshMessage] = useState(false);
  const [refreshButtonColor, setRefreshButtonColor] = useState('#22c55e');
  const [opticalStatus, setOpticalStatus] = useState({
    OPT1A_LOS: null, OPT1B_LOS: null,
    OPT2A_LOS: null, OPT2B_LOS: null,
    OPT1A_LOF: null, OPT1A_LE: null, OPT1A_BER: null,
    OPT1B_LOF: null, OPT1B_LE: null, OPT1B_BER: null,
    OPT2A_LOF: null, OPT2A_LE: null, OPT2A_BER: null,
    OPT2B_LOF: null, OPT2B_LE: null, OPT2B_BER: null,
});
const [poeLinkStatus, setPoeLinkStatus] = useState({
  EthPort1Link: null, EthPort2Link: null, EthPort3Link: null, EthPort4Link: null,
  EthPort5Link: null, EthPort6Link: null, EthPort7Link: null, EthPort8Link: null,
});
// New State for EM4Quad Port Status (8 ports per slot)
const [em4QuadStatus, setEm4QuadStatus] = useState({
  slot1: { status: Array(4).fill(0), mode: Array(4).fill(0) },
  slot2: { status: Array(4).fill(0), mode: Array(4).fill(0) },
  slot3: { status: Array(4).fill(0), mode: Array(4).fill(0) },
});
 // NEW STATE
const [slotTypes, setSlotTypes] = useState({
  slot1: 'NoCard', slot2: 'NoCard', slot3: 'NoCard', slot4: 'NoCard',
  slot5: 'NoCard', slot6: 'NoCard', slot7: 'NoCard', slot8: 'NoCard',
}); 
const [e1PortStatus, setE1PortStatus] = useState({
  e1Port1Link: null, e1Port2Link:null, e1Port3Link: null, e1Port4Link: null,
  e1Port5Link: null, e1Port6Link: null, e1Port7Link: null, e1Port8Link: null,
});
const setCurrentPort = async (ip, community, deviceType, portNumber) => {
  try {
    const response = await axios.post(
      `${API_BASE_URL}/api/snmp/set`,
      {
        ip,
        community,
        deviceType,
        category: "Slot_info",
        operations: [{ oidKey: "PortNo", value: portNumber, type: "integer" }],
      },
      { withCredentials: true }
    );

    if (response.data.status !== "Success") throw new Error(`Failed to set port ${portNumber}`);
    await new Promise((resolve) => setTimeout(resolve, 300));
  } catch (err) {
    console.error(`Failed to set port ${portNumber}:`, err);
    throw err;
  }
};

const setCurrentslot = async (ip, community, deviceType, slotNumber) => {
  try {
    const response = await axios.post(
      `${API_BASE_URL}/api/snmp/set`,
      {
        ip,
        community,
        deviceType,
        category: "Slot_info",
        operations: [{ oidKey: "Slot_no", value: slotNumber, type: "integer" }],
      },
      { withCredentials: true }
    );

    if (response.data.status !== "Success") throw new Error(`Failed to set slot ${slotNumber}`);
    await new Promise((resolve) => setTimeout(resolve, 300));
  } catch (err) {
    console.error(`Failed to set slot ${slotNumber}:`, err);
    throw err;
  }
};
// Poll EM4Quad Status for Slots 1,2,3
const pollEM4QuadSlots = async (ip, community, deviceType) => {
const result = {
    slot1: { status: Array(4).fill(0), mode: Array(4).fill(0) },
    slot2: { status: Array(4).fill(0), mode: Array(4).fill(0) },
    slot3: { status: Array(4).fill(0), mode: Array(4).fill(0) },
  };
  for (let slot = 1; slot <= 3; slot++) {
    if (slotTypes[`slot${slot}`] !== 'EM4Quad') continue;

    try {
      await setCurrentslot(ip, community, deviceType, slot);

      for (let port = 1; port <= 4; port++) {
        await setCurrentPort(ip, community, deviceType, port);

        const res = await axios.post(`${API_BASE_URL}/api/snmp/get-data`, {
          ip,
          community,
          deviceType,
          category: "Slot_info",
          oidKeys: ["EnMQuadStatus","EnMQuadMode"],   // Change this OID if you have better one
        }, { withCredentials: true });

     const modeValue   = parseInt(res.data?.results?.EnMQuadMode   || 0, 10);

        const index = port - 1;

        result[`slot${slot}`].status[index] = statusValue;
        result[`slot${slot}`].mode[index]   = modeValue;
      }
    } catch (err) {
      console.error(`Failed to poll Slot ${slot}`, err);
    }
  }

 
    // === ADD THIS FOR DEBUG ===
  console.log("✅ EM4Quad Status Updated:", {
    slot1: result.slot1,
    slot2: result.slot2,
    slot3: result.slot3
  });
  return result;
};
 const fetchData = async (nodeIdParam, isManual = false) => {
     if (!isManual && loading === true) {
    // Do nothing extra - loading is already true from useState
  }
   try {
    const res = await axios.get(`${API_BASE_URL}/api/hierarchical-data/${nodeIdParam}`, { withCredentials: true });
    setNodeData(res.data);

    // ==================== NEW SNMP CALL FOR SLOTS ====================
// ==================== FETCH SLOT TYPES ====================
if (res.data) {
  const nodeDetails = res.data;

  // Debug: See what you actually have
  console.log("Node Details for SNMP:", {
    ip: nodeDetails.ip_address || nodeDetails.ip,
    community: nodeDetails.community,
    device_model: nodeDetails.device_model || nodeDetails.deviceType
  });

  const slotInfoRes = await axios.post(
    `${API_BASE_URL}/api/snmp/get-data`,
    {
      ip: nodeDetails.ip_address || nodeDetails.ip,                    // ← Most common
      community: nodeDetails.community || nodeDetails.snmp_community,
      deviceType: nodeDetails.device_model || nodeDetails.model || nodeDetails.deviceType,
      category: 'timeslot_mapping',
      oidKeys: [
        'slot1_info', 'slot2_info', 'slot3_info', 'slot4_info',
        'slot5_info', 'slot6_info', 'slot7_info', 'slot8_info',
      ],
    },
    { withCredentials: true }
  );
  // ==================== FETCH OPTICAL STATUS ====================
const opticalRes = await axios.post(
  `${API_BASE_URL}/api/snmp/get-data`,
  {
    ip: nodeDetails.ip_address || nodeDetails.ip,
    community: nodeDetails.community || nodeDetails.snmp_community,
    deviceType: nodeDetails.device_model || nodeDetails.model || nodeDetails.deviceType,
    category: 'optical_logical_eth_status',
    oidKeys: [
      'OPT1A_LOS', 'OPT1A_LOF', 'OPT1A_LE', 'OPT1A_BER',
      'OPT1B_LOS', 'OPT1B_LOF', 'OPT1B_LE', 'OPT1B_BER',
      'OPT2A_LOS', 'OPT2A_LOF', 'OPT2A_LE', 'OPT2A_BER',
      'OPT2B_LOS', 'OPT2B_LOF', 'OPT2B_LE', 'OPT2B_BER',
    ],
  },
  { withCredentials: true }
);

const opticalData = opticalRes.data?.results || opticalRes.data || {};

// Update state
setOpticalStatus({
  OPT1A_LOS: parseInt(opticalData.OPT1A_LOS || 1, 10),
  OPT1A_LOF: parseInt(opticalData.OPT1A_LOF || 1, 10),
  OPT1A_LE:  parseInt(opticalData.OPT1A_LE  || 1, 10),
  OPT1A_BER: parseInt(opticalData.OPT1A_BER || 1, 10),

  OPT1B_LOS: parseInt(opticalData.OPT1B_LOS || 1, 10),
  OPT1B_LOF: parseInt(opticalData.OPT1B_LOF || 1, 10),
  OPT1B_LE:  parseInt(opticalData.OPT1B_LE  || 1, 10),
  OPT1B_BER: parseInt(opticalData.OPT1B_BER || 1, 10),

  OPT2A_LOS: parseInt(opticalData.OPT2A_LOS || 1, 10),
  OPT2A_LOF: parseInt(opticalData.OPT2A_LOF || 1, 10),
  OPT2A_LE:  parseInt(opticalData.OPT2A_LE  || 1, 10),
  OPT2A_BER: parseInt(opticalData.OPT2A_BER || 1, 10),

  OPT2B_LOS: parseInt(opticalData.OPT2B_LOS || 1, 10),
  OPT2B_LOF: parseInt(opticalData.OPT2B_LOF || 1, 10),
  OPT2B_LE:  parseInt(opticalData.OPT2B_LE  || 1, 10),
  OPT2B_BER: parseInt(opticalData.OPT2B_BER || 1, 10),
});

console.log("✅ Final opticalStatus state:", {
OPT1A_LOS: parseInt(opticalData.OPT1A_LOS || 1, 10),
  OPT1A_LOF: parseInt(opticalData.OPT1A_LOF || 1, 10),
  OPT1A_LE:  parseInt(opticalData.OPT1A_LE  || 1, 10),
  OPT1A_BER: parseInt(opticalData.OPT1A_BER || 1, 10),

  OPT1B_LOS: parseInt(opticalData.OPT1B_LOS || 1, 10),
  OPT1B_LOF: parseInt(opticalData.OPT1B_LOF || 1, 10),
  OPT1B_LE:  parseInt(opticalData.OPT1B_LE  || 1, 10),
  OPT1B_BER: parseInt(opticalData.OPT1B_BER || 1, 10),

  OPT2A_LOS: parseInt(opticalData.OPT2A_LOS || 1, 10),
  OPT2A_LOF: parseInt(opticalData.OPT2A_LOF || 1, 10),
  OPT2A_LE:  parseInt(opticalData.OPT2A_LE  || 1, 10),
  OPT2A_BER: parseInt(opticalData.OPT2A_BER || 1, 10),

  OPT2B_LOS: parseInt(opticalData.OPT2B_LOS || 1, 10),
  OPT2B_LOF: parseInt(opticalData.OPT2B_LOF || 1, 10),
  OPT2B_LE:  parseInt(opticalData.OPT2B_LE  || 1, 10),
  OPT2B_BER: parseInt(opticalData.OPT2B_BER || 1, 10),
});
// ==================== FETCH POE / ETH PORT STATUS ====================
const poeRes = await axios.post(
  `${API_BASE_URL}/api/snmp/get-data`,
  {
    ip: nodeDetails.ip_address || nodeDetails.ip,
    community: nodeDetails.community || nodeDetails.snmp_community,
    deviceType: nodeDetails.device_model || nodeDetails.model || nodeDetails.deviceType,
    category: 'EthPort_status',           // ← Change category if needed
    oidKeys: [
      'EthPort1Link', 'EthPort2Link', 'EthPort3Link', 'EthPort4Link',
      'EthPort5Link', 'EthPort6Link', 'EthPort7Link', 'EthPort8Link',
    ],
  },
  { withCredentials: true }
);

const poeData = poeRes.data?.results || poeRes.data || {};

setPoeLinkStatus({
  EthPort1Link: parseInt(poeData.EthPort1Link || 0, 10),
  EthPort2Link: parseInt(poeData.EthPort2Link || 0, 10),
  EthPort3Link: parseInt(poeData.EthPort3Link || 0, 10),
  EthPort4Link: parseInt(poeData.EthPort4Link || 0, 10),
  EthPort5Link: parseInt(poeData.EthPort5Link || 0, 10),
  EthPort6Link: parseInt(poeData.EthPort6Link || 0, 10),
  EthPort7Link: parseInt(poeData.EthPort7Link || 0, 10),
  EthPort8Link: parseInt(poeData.EthPort8Link || 0, 10),
});
console.log("POE Link Status (after parse):", {
  EthPort1Link: parseInt(poeData.EthPort1Link || 0, 10),
  EthPort2Link: parseInt(poeData.EthPort2Link || 0, 10),
  EthPort3Link: parseInt(poeData.EthPort3Link || 0, 10),
  EthPort4Link: parseInt(poeData.EthPort4Link || 0, 10),
  EthPort5Link: parseInt(poeData.EthPort5Link || 0, 10),
  EthPort6Link: parseInt(poeData.EthPort6Link || 0, 10),
  EthPort7Link: parseInt(poeData.EthPort7Link || 0, 10),
  EthPort8Link: parseInt(poeData.EthPort8Link || 0, 10),
});
  console.log("🔍 Raw Slot Response:", slotInfoRes.data);
  // ==================== FETCH E1 PORT STATUS ====================
const e1Res = await axios.post(
  `${API_BASE_URL}/api/snmp/get-data`,
  {
    ip: nodeDetails.ip_address || nodeDetails.ip,
    community: nodeDetails.community || nodeDetails.snmp_community,
    deviceType: nodeDetails.device_model || nodeDetails.model || nodeDetails.deviceType,
    category: 'E1_pot_Status',          // ← Confirm this exact category name
    oidKeys: [
      'e1Port1Link', 'e1Port2Link', 'e1Port3Link', 'e1Port4Link',
      'e1Port5Link', 'e1Port6Link', 'e1Port7Link', 'e1Port8Link',
    ],
  },
  { withCredentials: true }
);

const e1Data = e1Res.data?.results || e1Res.data || {};

setE1PortStatus({
  e1Port1Link: parseInt(e1Data.e1Port1Link || 1, 10),
  e1Port2Link: parseInt(e1Data.e1Port2Link || 1, 10),
  e1Port3Link: parseInt(e1Data.e1Port3Link || 1, 10),
  e1Port4Link: parseInt(e1Data.e1Port4Link || 1, 10),
  e1Port5Link: parseInt(e1Data.e1Port5Link || 1, 10),
  e1Port6Link: parseInt(e1Data.e1Port6Link || 1, 10),
  e1Port7Link: parseInt(e1Data.e1Port7Link || 1, 10),
  e1Port8Link: parseInt(e1Data.e1Port8Link || 1, 10),
});

console.log("E1 Port Status Loaded:", e1Data);
  const slotResults = slotInfoRes.data?.results || slotInfoRes.data || {};

  const newSlotTypes = {};
  
  for (let i = 1; i <= 8; i++) {
    const valueStr = slotResults[`slot${i}_info`];
    const value = valueStr ? parseInt(valueStr, 10) : 15;
    
    const cardType = CARD_TYPE_MAP[value] || CARD_TYPE_MAP[valueStr] || 'NoCard';
    
    newSlotTypes[`slot${i}`] = cardType;
    
    console.log(`Slot ${i} → Value: ${value} → Card: ${cardType}`);
  }

  setSlotTypes(newSlotTypes);
    // === POLL EM4Quad Status ===
      const ip = nodeDetails.ip_address || nodeDetails.ip;
      const community = nodeDetails.community || nodeDetails.snmp_community;
      const deviceType = nodeDetails.device_model || nodeDetails.model || nodeDetails.deviceType;

      if (ip && community && deviceType) {
        console.log("🚀 Starting EM4Quad Polling for slots 1-3...");
        const em4Data = await pollEM4QuadSlots(ip, community, deviceType);  // ← Save the result
setEm4QuadStatus(em4Data);   
      }
}
    

 if (isManual) {
      toast.success('Refresh successful');
    }
  } catch (err) {
    console.error("Refresh error:", err);
    if (isManual) {
      toast.error('Refresh failed');
      setError(err.message);
    }
      } finally {
    // This will run after success or error
    if (!isManual) {
      setLoading(false);
    }
    
  }
};

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const nodeIdParam = params.get('nodesnum');
    if (nodeIdParam) fetchData(nodeIdParam);
    else setError('No node ID specified');
  }, []);
  // ====================== AUTO REFRESH WITH COUNTDOWN (Final Version) ======================
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const nodeIdParam = params.get('nodesnum');
    if (!nodeIdParam) return;

    let interval = null;

    if (isAutoRefreshEnabled) {
      console.log("✅ Auto Refresh ENABLED");
      setCountdown(5);

      interval = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            console.log("🔄 Auto Refresh Triggered");
            fetchData(nodeIdParam, false);
            return 5; // Reset countdown
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      console.log("⛔ Auto Refresh DISABLED");
      setCountdown(null);
    }

    // Cleanup
    return () => {
      if (interval) {
        clearInterval(interval);
        console.log("🧹 Auto Refresh interval cleared");
      }
    };
  }, [isAutoRefreshEnabled]);   // Important: Depend only on toggle
  // =========================================================================
  const handleRefresh = () => {
    const nodeId = new URLSearchParams(window.location.search).get('nodesnum');
    if (nodeId) fetchData(nodeId, true);
  };

const handleClose = () => {
  window.close();   
};

  if (loading) {
    return (
     <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <div className="animate-spin h-12 w-12 border-b-2 border-blue-600 rounded-full mx-auto mb-4" />
        <p className="text-gray-600">Loading TANSY Rack...</p>
      </div>
    </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-md mx-auto bg-white p-8 rounded-lg shadow text-center">
          <h2 className="text-red-600 text-xl mb-4">Error</h2>
          <p className="mb-6">{error}</p>
          <button onClick={handleRefresh} className="bg-green-600 text-white px-6 py-2 rounded mr-3">Retry</button>
          <button onClick={handleClose} className="bg-gray-600 text-white px-6 py-2 rounded">Close</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-[AUTO] mx-auto bg-white rounded-xl shadow-lg p-6">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-semibold text-gray-800">
            TANSY Rack View — {nodeData?.name || 'N/A'}
          </h1>

          <div className="flex items-center gap-3">
            {/* Info Tooltip */}
            <div
              className="relative"
              onMouseEnter={() => setIsTooltipVisible(true)}
              onMouseLeave={() => setIsTooltipVisible(false)}
            >
              <button className="p-2 rounded-md bg-blue-600 text-white hover:bg-blue-700">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 16v-4" />
                  <path d="M12 8h.01" />
                </svg>
              </button>

              {isTooltipVisible && (
                <div className="absolute right-0 top-10 w-72 bg-gray-800 text-white text-sm p-3 rounded-lg shadow-xl z-50">
                  <strong>Controls:</strong><br />
                  • Mouse Wheel Up → Zoom In<br />
                  • Mouse Wheel Down → Zoom Out<br />
                  • Click + Drag → Pan / Move
                </div>
              )}
            </div>
 <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-600"></span>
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
            </div>
          <button
  onClick={handleRefresh}
  disabled={isAutoRefreshEnabled}
  className={`flex items-center gap-2 px-5 py-2.5 rounded-lg transition ${
    isAutoRefreshEnabled 
      ? 'bg-gray-400 cursor-not-allowed' 
      : 'bg-green-600 hover:bg-green-700'
  } text-white`}
>
  <RefreshCw size={18} /> Refresh
</button>

            <button
              onClick={handleClose}
              className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-5 py-2.5 rounded-lg transition"
            >
              <X size={18} /> Close
            </button>
          </div>
        </div>

        {/* IP Info */}
        <div className="mb-4 text-sm text-gray-700">
  <p>
    <span className="font-medium">IP Address:</span> 
    {nodeData?.ip || nodeData?.ip_address || nodeData?.primary_ip || 'N/A'}
  </p>
{/* Countdown / Refresh Message */}
        {(showRefreshMessage || countdown !== null) && (
          <div
            style={{
              margin: '10px 0 15px 0',
              padding: '10px',
              backgroundColor: refreshButtonColor === '#ff0000' ? '#fee2e2' : '#d1fae5',
              color: refreshButtonColor === '#ff0000' ? '#dc2626' : '#065f46',
              borderRadius: '6px',
              textAlign: 'center',
              fontWeight: '500',
            }}
          >
            {countdown !== null
              ? `Refreshing in ${countdown}...`
              : refreshMessage}
          </div>
        )}
</div>

        {/* Zoomable Area - Fixed Height */}
        <div className="border border-gray-300 rounded-lg overflow-hidden" style={{ height: 'calc(100vh - 220px)' }}>
          <TransformWrapper
            initialScale={0.85}
            minScale={0.4}
            maxScale={3}
            centerOnInit
            wheel={{ step: 0.08 }}
            pinch={{ step: 0.08 }}
          >
            <TransformComponent
              wrapperStyle={{ width: '100%', height: '100%' }}
              contentStyle={{ width: '100%', height: '100%' }}
            >
              <Rack
                powerSupplyStatuses={powerSupplyStatuses}
                masterLedStatus={masterLedStatus}
                slaveLedStatus={slaveLedStatus}
                slotTypes={slotTypes}
                 opticalStatus={opticalStatus} 
                 em4QuadStatus={em4QuadStatus}
                 poeLinkStatus={poeLinkStatus}
                 e1PortStatus={e1PortStatus} 
              />
            </TransformComponent>
          </TransformWrapper>
        </div>
      </div>
    </div>
  );
}

export default TansyfrontPanel;