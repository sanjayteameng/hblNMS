import React, { useEffect, useState, useRef, useMemo } from 'react';
import { ZoomIn, ZoomOut, Maximize2, X, Save, RefreshCw } from 'lucide-react';
import { toast } from 'react-toastify';
import axios from 'axios';
import { API_BASE_URL } from '../config';
import usePingCheck from './usePingCheck';
import { io } from 'socket.io-client';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch'; // New import
import { motion } from 'framer-motion';
import logo from '../assets/lockk.png';

// SVGLED Component
// Add blinking animation

const SVGLED = ({
  isOn,
  size = 12,
  onClick,
  color = 'green',
  opacity = 1,
  blinking = false,
  isInputSlot = false,
}) => {
  const fillColor = isOn
    ? color === 'red'
      ? '#ff0000'
      : '#00ff00'
    : '#333333'; // Gray when off for all LEDs
  const glow = isOn
    ? `drop-shadow(0 0 4px ${color === 'red' ? '#ff0000' : '#00ff00'})`
    : 'none';

  return (
    <>
      <svg
        width={size}
        height={size}
        viewBox="0 0 12 12"
        style={{
          filter: glow,
          cursor: onClick ? 'pointer' : 'default',
          opacity,
          animation: isOn && blinking ? `blink 0.6s infinite` : 'none',
        }}
      >
        <circle
          cx="6"
          cy="6"
          r="5"
          fill={fillColor}
          stroke="#666"
          strokeWidth="1"
          onClick={onClick}
          title={isOn ? 'Active' : 'Inactive'}
        />
        {isOn && <circle cx="6" cy="6" r="3" fill="rgba(255, 255, 255, 0.5)" />}
      </svg>
    </>
  );
};
// FaEthernetIcon Component
const FaEthernetIcon = ({
  size = 24,
  color = 'currentColor',
  className = '',
}) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      fill={color}
      viewBox="0 0 512 512"
      className={className}
    >
      <path d="M496 192h-48v-48c0-8.8-7.2-16-16-16h-48V80c0-8.8-7.2-16-16-16H144c-8.8 0-16 7.2-16 16v48H80c-8.8 0-16 7.2-16 16v48H16c-8.8 0-16 7.2-16 16v224c0 8.8 7.2 16 16 16h80V320h32v128h64V320h32v128h64V320h32v128h64V320h32v128h80c8.8 0 16-7.2 16-16V208c0-8.8-7.2-16-16-16z" />
    </svg>
  );
};

// BsEthernetIcon Component
const BsEthernetIcon = ({
  size = 24,
  color = 'currentColor',
  className = '',
}) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      fill={color}
      viewBox="0 0 16 16"
      className={className}
    >
      <path d="M14 13.5v-7a.5.5 0 0 0-.5-.5H12V4.5a.5.5 0 0 0-.5-.5h-1v-.5A.5.5 0 0 0 10 3H6a.5.5 0 0 0-.5.5V4h-1a.5.5 0 0 0-.5.5V6H2.5a.5.5 0 0 0-.5.5v7a.5.5 0 0 0 .5.5h11a.5.5 0 0 0 .5-.5ZM3.75 11h.5a.25.25 0 0 1 .25.25v1.5a.25.25 0 0 1-.25.25h-.5a.25.25 0 0 1-.25-.25v-1.5a.25.25 0 0 1 .25-.25Zm2 0h.5a.25.25 0 0 1 .25.25v1.5a.25.25 0 0 1-.25.25h-.5a.25.25 0 0 1-.25-.25v-1.5a.25.25 0 0 1 .25-.25Zm1.75.25a.25.25 0 0 1 .25-.25h.5a.25.25 0 0 1 .25.25v1.5a.25.25 0 0 1-.25.25h-.5a.25.25 0 0 1-.25-.25v-1.5ZM9.75 11h.5a.25.25 0 0 1 .25.25v1.5a.25.25 0 0 1-.25.25h-.5a.25.25 0 0 1-.25-.25v-1.5a.25.25 0 0 1 .25-.25Zm1.75.25a.25.25 0 0 1 .25-.25h.5a.25.25 0 0 1 .25.25v1.5a.25.25 0 0 1-.25.25h-.5a.25.25 0 0 1-.25-.25v-1.5Z" />
    </svg>
  );
};

// PatternGrid Component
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
        )),
      )}
    </g>
  );
};

// PowerSupplyPanel Component
const PowerSupplyPanel = ({
  x,
  y,
  size = 'medium',
  id,
  powerSupplyStatuses = { PS1Status: 0, PS2Status: 0 },
  activeTab,
}) => {
  const dimensions = {
    small: { width: 150, height: 130, fontSize: 10, titleY: 25, ledY: 35 },
    medium: { width: 150, height: 130, fontSize: 10, titleY: 25, ledY: 35 },
    large: { width: 150, height: 420, fontSize: 11, titleY: 160, ledY: 40 },
  };

  const { width, height, fontSize, titleY, ledY } = dimensions[size];

  // Initialize ledStates for the 4x2 grid (only used for id="PS2" non-PS1/PS2 LEDs)
  const [ledStates, setLedStates] = useState(
    Array(5)
      .fill()
      .map(() => Array(2).fill(false)),
  );

  // Update ledStates only when reset is triggered, not for PS1/PS2 LEDs
  const handleReset = () => {
    setLedStates(
      Array(5)
        .fill()
        .map(() => Array(2).fill(false)),
    );
  };

  const ledSize = 12;
  const ledSpacing = 5;

  const getPanelLabel = (id) => {
    switch (id) {
      case 'PS1':
        return 'FNMUX PWR SUPPLY 2';
      case 'PS3':
        return 'FNMUX PWR SUPPLY 1';
      case 'PS2':
        return 'FnMUX-PWR Ctrl Card';
      default:
        return 'FNMUX PWR CARD';
    }
  };

  // Modified ElectroMechCounter for display only (smaller size)
  // const ElectroMechCounterDisplay = React.memo(({ targetCount }) => {
  //   const [count, setCount] = useState(targetCount || 0);
  //   const [isAnimating, setIsAnimating] = useState(false);

  //   useEffect(() => {
  //     if (targetCount !== undefined && targetCount !== count) {
  //       setIsAnimating(true);
  //       setCount(targetCount);
  //       setTimeout(() => setIsAnimating(false), 300); // Enable smooth transition
  //     }
  //   }, [targetCount, count]);

  //   const getDigits = (num) => {
  //     return String(Math.abs(num)).padStart(6, '0').split('').map(Number);
  //   };

  //   const digits = getDigits(count);

  //   const DigitWheel = ({ digit, position }) => {
  //     const digitHeight = 24;
  //     const wheelOffset = -digit * digitHeight;

  //     return (
  //       <g>
  //         <rect
  //           x={position * 27}
  //           y={0}
  //           width={27}
  //           height={30}
  //           fill="url(#metalFrame)"
  //           stroke="#333"
  //           strokeWidth="0.6"
  //           rx="2"
  //         />
  //         <defs>
  //           <clipPath id={`clip-${position}`}>
  //             <rect x={position * 27} y={3} width={27} height={18} />
  //           </clipPath>
  //         </defs>
  //         <g clipPath={`url(#clip-${position})`}>
  //           <g transform={`translate(0, ${wheelOffset})`}>
  //             {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
  //               <text
  //                 key={num}
  //                 x={position * 27 + 13.5}
  //                 y={num * digitHeight + 18}
  //                 textAnchor="middle"
  //                 fontSize="16"
  //                 fontFamily="monospace"
  //                 fontWeight="bold"
  //                 fill="white"
  //                 style={{
  //                   textShadow: '0 0 3px #00ff41',
  //                   transition: isAnimating ? 'none' : 'transform 0.3s ease',
  //                 }}
  //               >
  //                 {num}
  //               </text>
  //             ))}
  //           </g>
  //         </g>
  //         <rect
  //           x={position * 27 + 1.2}
  //           y={1.2}
  //           width={24.6}
  //           height={27.6}
  //           fill="none"
  //           stroke="#00ff41"
  //           strokeWidth="0.3"
  //           rx="1.2"
  //           opacity="0.3"
  //         />
  //         <line
  //           x1={position * 27}
  //           y1={15}
  //           x2={position * 27 + 27}
  //           y2={15}
  //           stroke="#555"
  //           strokeWidth="0.3"
  //           opacity="0.7"
  //         />
  //       </g>
  //     );
  //   };

  //   return (
  //     <svg width="110" height="50" viewBox="0 0 200 80">
  //       <g transform="translate(0, -10)">
  //         {' '}
  //         {/* move up by 10px */}
  //         <defs>
  //           <linearGradient id="outerFrame" x1="0%" y1="0%" x2="0%" y2="100%">
  //             <stop offset="0%" stopColor="#4a4a4a" />
  //             <stop offset="20%" stopColor="#2a2a2a" />
  //             <stop offset="50%" stopColor="#1a1a1a" />
  //             <stop offset="80%" stopColor="#2a2a2a" />
  //             <stop offset="100%" stopColor="#4a4a4a" />
  //           </linearGradient>
  //           <linearGradient id="innerFrame" x1="0%" y1="0%" x2="0%" y2="100%">
  //             <stop offset="0%" stopColor="#333" />
  //             <stop offset="50%" stopColor="#111" />
  //             <stop offset="100%" stopColor="#333" />
  //           </linearGradient>
  //           <linearGradient id="metalFrame" x1="0%" y1="0%" x2="0%" y2="100%">
  //             <stop offset="0%" stopColor="#555" />
  //             <stop offset="30%" stopColor="#333" />
  //             <stop offset="70%" stopColor="#222" />
  //             <stop offset="100%" stopColor="#444" />
  //           </linearGradient>
  //           <linearGradient
  //             id="glassGradient"
  //             x1="0%"
  //             y1="0%"
  //             x2="0%"
  //             y2="100%"
  //           >
  //             <stop offset="0%" stopColor="rgba(255,255,255,0.3)" />
  //             <stop offset="100%" stopColor="rgba(255,255,255,0.0)" />
  //           </linearGradient>
  //           <filter id="dropShadow">
  //             <feDropShadow dx="2" dy="4" stdDeviation="3" floodOpacity="0.5" />
  //           </filter>
  //         </defs>
  //         {/* Outer frame with shadow */}
  //         <rect
  //           width="190"
  //           height="70"
  //           x="5"
  //           y="5"
  //           fill="url(#outerFrame)"
  //           stroke="#666"
  //           strokeWidth="1.5"
  //           rx="8"
  //           filter="url(#dropShadow)"
  //         />
  //         {/* Inner recessed frame */}
  //         <rect
  //           x="12"
  //           y="12"
  //           width="176"
  //           height="56"
  //           fill="url(#innerFrame)"
  //           stroke="#555"
  //           strokeWidth="1"
  //           rx="4"
  //         />
  //         {/* Counter housing */}
  //         <rect
  //           x="16"
  //           y="16"
  //           width="168"
  //           height="48"
  //           fill="#0a0a0a"
  //           stroke="#333"
  //           strokeWidth="0.8"
  //           rx="3"
  //         />
  //         {/* Digit wheels */}
  //         <g transform="translate(19, 24)">
  //           {digits.map((digit, index) => (
  //             <DigitWheel key={index} digit={digit} position={index} />
  //           ))}
  //         </g>
  //         {/* Top glass overlay */}
  //         <rect
  //           x="16"
  //           y="16"
  //           width="168"
  //           height="24"
  //           fill="url(#glassGradient)"
  //           rx="3"
  //         />
  //         {/* Corner screws */}
  //         <circle
  //           cx="20"
  //           cy="20"
  //           r="2"
  //           fill="#444"
  //           stroke="#666"
  //           strokeWidth="0.5"
  //         />
  //         <circle
  //           cx="180"
  //           cy="20"
  //           r="2"
  //           fill="#444"
  //           stroke="#666"
  //           strokeWidth="0.5"
  //         />
  //         <circle
  //           cx="20"
  //           cy="60"
  //           r="2"
  //           fill="#444"
  //           stroke="#666"
  //           strokeWidth="0.5"
  //         />
  //         <circle
  //           cx="180"
  //           cy="60"
  //           r="2"
  //           fill="#444"
  //           stroke="#666"
  //           strokeWidth="0.5"
  //         />
  //         <line
  //           x1="18"
  //           y1="20"
  //           x2="22"
  //           y2="20"
  //           stroke="#666"
  //           strokeWidth="0.3"
  //         />
  //         <line
  //           x1="20"
  //           y1="18"
  //           x2="20"
  //           y2="22"
  //           stroke="#666"
  //           strokeWidth="0.3"
  //         />
  //         <line
  //           x1="178"
  //           y1="20"
  //           x2="182"
  //           y2="20"
  //           stroke="#666"
  //           strokeWidth="0.3"
  //         />
  //         <line
  //           x1="180"
  //           y1="18"
  //           x2="180"
  //           y2="22"
  //           stroke="#666"
  //           strokeWidth="0.3"
  //         />
  //         <line
  //           x1="18"
  //           y1="60"
  //           x2="22"
  //           y2="60"
  //           stroke="#666"
  //           strokeWidth="0.3"
  //         />
  //         <line
  //           x1="20"
  //           y1="58"
  //           x2="20"
  //           y2="62"
  //           stroke="#666"
  //           strokeWidth="0.3"
  //         />
  //         <line
  //           x1="178"
  //           y1="60"
  //           x2="182"
  //           y2="60"
  //           stroke="#666"
  //           strokeWidth="0.3"
  //         />
  //         <line
  //           x1="180"
  //           y1="58"
  //           x2="180"
  //           y2="62"
  //           stroke="#666"
  //           strokeWidth="0.3"
  //         />
  //       </g>
  //     </svg>
  //   );
  // });
  return (
    <svg
      x={x}
      y={y}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
    >
      <defs>
        <filter id="shadow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow
            dx="0"
            dy="2"
            stdDeviation="2"
            floodColor="rgba(0, 0, 0, 0.2)"
          />
        </filter>
        <filter id="led-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow
            dx="0"
            dy="0"
            stdDeviation="4"
            floodColor="#00ff00"
            floodOpacity="0.5"
          />
        </filter>
        <radialGradient id="blackGrad">
          <stop offset="0%" stopColor="#555" />
          <stop offset="100%" stopColor="#111" />
        </radialGradient>
        <radialGradient id="redGrad">
          <stop offset="0%" stopColor="#ff6b6b" />
          <stop offset="100%" stopColor="#dc2626" />
        </radialGradient>
        <filter id="button-shadow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="2" dy="3" stdDeviation="2" floodOpacity="0.3" />
        </filter>
      </defs>
      <rect
        x="2"
        y="2"
        width={width - 4}
        height={height - 4}
        fill="#ffffff"
        stroke="#000000"
        strokeWidth="2"
        rx="4"
      />
      <text
        x={width / 2}
        y={titleY}
        fontFamily="Arial"
        fontSize={fontSize}
        fontWeight="bold"
        textAnchor="middle"
        fill="#ff0000"
      >
        {getPanelLabel(id)}
      </text>
      {/* Add logo.png for id="PS2" below the title */}
      {id === 'PS2' && (
        <>
          <text
            x={13} // Fixed positive x to ensure visibility, left of logo
            y={titleY + 45} // Center vertically with logo (y=titleY + 10 + height/2)
            fontFamily="Arial"
            fontSize="7"
            fontWeight="bold"
            fill="#000000"
            textAnchor="start"
          >
            LOCK SWITCH
          </text>
          <image
            href={logo}
            x={width / 1.5 - 50} // Center the image (adjust width as needed)
            y={titleY + 10} // Position below the title
            width="100" // Adjust based on your logo's size
            height="70" // Adjust based on your logo's size
          />
        </>
      )}
      {id === 'PS1' || id === 'PS3' ? (
        <>
          <text
            x={width / 2 - 5}
            y={ledY + 33}
            fontFamily="Bold Arial"
            fontWeight="bold"
            fontSize={fontSize - 2}
            fill="#000000"
            textAnchor="middle"
          >
            5V
          </text>
          <rect
            x="20"
            y={ledY + 40}
            width="110"
            height="30"
            fill={
              id === 'PS1'
                ? (powerSupplyStatuses?.PS2Status ?? 0) === 1
                  ? '#00ff00'
                  : '#333333'
                : (powerSupplyStatuses?.PS1Status ?? 0) === 1
                  ? '#00ff00'
                  : '#333333'
            }
            stroke="#000000"
            strokeWidth="1"
            rx="2"
            filter={
              id === 'PS1'
                ? (powerSupplyStatuses?.PS2Status ?? 0) === 1
                  ? 'url(#led-glow)'
                  : 'none'
                : (powerSupplyStatuses?.PS1Status ?? 0) === 1
                  ? 'url(#led-glow)'
                  : 'none'
            }
            title={
              id === 'PS1'
                ? (powerSupplyStatuses?.PS2Status ?? 0) === 1
                  ? 'Active'
                  : 'Inactive'
                : (powerSupplyStatuses?.PS1Status ?? 0) === 1
                  ? 'Active'
                  : 'Inactive'
            }
          />
        </>
      ) : (
        <>
          <g transform={`translate(55, ${ledY + 5})`}>
            {' '}
            {/* Adjusted y to 80 to fit 5 rows */}
            {ledStates.map((row, rowIndex) => (
              <g
                key={`row-${rowIndex}`}
                transform={`translate(0, ${rowIndex * (ledSize + ledSpacing)})`}
              >
                {row.map((isOn, colIndex) => (
                  <g
                    key={`led-${rowIndex}-${colIndex}`}
                    transform={`translate(${colIndex * (ledSize + ledSpacing)}, 0)`}
                  >
                    {rowIndex === 0 && colIndex === 0 && (
                      <text
                        x={-10}
                        y={9}
                        fontFamily="Arial"
                        fontSize="8"
                        fill="#000000"
                        textAnchor="middle"
                        fontWeight="bold"
                      >
                        3.3V
                      </text>
                    )}
                    {rowIndex === 0 && colIndex === 1 && (
                      <text
                        x={21}
                        y={9}
                        fontFamily="Arial"
                        fontSize="8"
                        fill="#000000"
                        textAnchor="middle"
                        fontWeight="bold"
                      >
                        5V
                      </text>
                    )}
                    {rowIndex === 1 && colIndex === 0 && (
                      <text
                        x={-10}
                        y={9}
                        fontFamily="Arial"
                        fontSize="8"
                        fill="#000000"
                        textAnchor="middle"
                        fontWeight="bold"
                      >
                        5V1
                      </text>
                    )}
                    {rowIndex === 1 && colIndex === 1 && (
                      <text
                        x={21}
                        y={9}
                        fontFamily="Arial"
                        fontSize="8"
                        fill="#000000"
                        textAnchor="middle"
                        fontWeight="bold"
                      >
                        5V2
                      </text>
                    )}
                    {rowIndex === 2 && colIndex === 0 && (
                      <text
                        x={-10}
                        y={9}
                        fontFamily="Arial"
                        fontSize="8"
                        fill="#000000"
                        textAnchor="middle"
                        fontWeight="bold"
                      >
                        12V1
                      </text>
                    )}
                    {rowIndex === 2 && colIndex === 1 && (
                      <text
                        x={21}
                        y={9}
                        fontFamily="Arial"
                        fontSize="8"
                        fill="#000000"
                        textAnchor="middle"
                        fontWeight="bold"
                      >
                        12V2
                      </text>
                    )}
                    {rowIndex === 3 && colIndex === 0 && (
                      <text
                        x={-10}
                        y={9}
                        fontFamily="Arial"
                        fontSize="8"
                        fill="#000000"
                        textAnchor="middle"
                        fontWeight="bold"
                      >
                        MCF
                      </text>
                    )}
                    {rowIndex === 3 && colIndex === 1 && (
                      <text
                        x={21}
                        y={9}
                        fontFamily="Arial"
                        fontSize="8"
                        fill="#000000"
                        textAnchor="middle"
                        fontWeight="bold"
                      >
                        SCF
                      </text>
                    )}
                    {rowIndex === 4 && colIndex === 0 && (
                      <text
                        x={-10}
                        y={9}
                        fontFamily="Arial"
                        fontSize="8"
                        fill="#000000"
                        textAnchor="middle"
                        fontWeight="bold"
                      >
                        PS1
                      </text>
                    )}
                    {rowIndex === 4 && colIndex === 1 && (
                      <text
                        x={21}
                        y={9}
                        fontFamily="Arial"
                        fontSize="8"
                        fill="#000000"
                        textAnchor="middle"
                        fontWeight="bold"
                      >
                        PS2
                      </text>
                    )}
                    <SVGLED
                      isOn={
                        rowIndex === 4 && colIndex === 0
                          ? powerSupplyStatuses?.PS1Status === 1 // PS1
                          : rowIndex === 4 && colIndex === 1
                            ? powerSupplyStatuses?.PS2Status === 1 // PS2
                            : isOn // 3.3V, 5V1, 12V1, MCF, 5V, 5V2, 12V2, SCF
                      }
                      size={ledSize}
                      color="green" // All LEDs green
                    />
                  </g>
                ))}
              </g>
            ))}
          </g>
          {/* Add ElectroMechCounter below LEDs */}
          <g transform={`translate(20, ${ledY + 290})`}>
            {' '}
            {/* <ElectroMechCounterDisplay
              targetCount={powerSupplyStatuses?.ElectroMechCounter ?? 0}
            /> */}
            {/* <text
              x="55" // Center of counter (width=100 / 2)
              y="50" // Below counter (counter height=50 + 10px gap)
              fontFamily="Arial"
              fontSize="7"
              fontWeight="bold"
              fill="#000000"
              textAnchor="middle"
            >
              COUNTER
            </text> */}
          </g>
          <>
            <text
              x={width - 75} // Left of button (button x=width - 80 - 20)
              y={height - 146 + 4} // Align vertically with button (cy=4)
              fontFamily="Arial"
              fontSize="7"
              fontWeight="bold"
              fill="#000000"
              textAnchor="end"
            >
              RESET SWITCH
            </text>
            <g transform={`translate(${width - 50}, ${height - 150})`}>
              <circle
                cx="3"
                cy="4"
                r="17"
                fill="url(#blackGrad)"
                filter="url(#button-shadow)"
              />
              <circle
                cx="3"
                cy="2"
                r="15"
                fill="url(#redGrad)"
                onClick={handleReset}
                style={{ cursor: 'not-allowed' }}
                className="hover:fill-red-500"
              />
              {/* <text
                x="3"
                y="3"
                fontFamily="Arial"
                fontSize="6"
                fill="#fff"
                textAnchor="middle"
                pointerEvents="none"
              >
                RESET
              </text> */}
            </g>
          </>
        </>
      )}
    </svg>
  );
};
const InputSlotPanel = ({
  size,
  label,
  nodeId,
  width = 370,
  height = 50,
  position,
  startNumber = 1,
  slotNumber,
  type,
  slotStatus,
  inputStatuses,
  outputStatuses,
  errorStatuses,
  opticalStatuses,
  readbackStatuses,
  resetIndicators = false,
  activeTab,
  powerSupplyStatuses, // Add new prop
  powerSupplyId, // Add new prop
}) => {
  const panelHeight = height;

  // Skip rendering CPU slots for tabs other than Tab 5
  if ((type === 'cpu-slot' || type === 'empty') && activeTab !== 4) {
    return null;
  }
  const rows = type === 'cpu-slot' ? 2 : type === 'powerSupply' ? 1 : 2; // Adjust rows for powerSupply
  const cols = type === 'cpu-slot' ? 10 : type === 'powerSupply' ? 2 : 17;
  const [ledStates, setLedStates] = useState(() => {
    const initialStates = Array(rows)
      .fill()
      .map(() => Array(cols).fill(false));
    if (type === 'powerSupply' && powerSupplyStatuses && powerSupplyId) {
      const statusKey = powerSupplyId === 'ps1' ? 'PS1Status' : 'PS2Status';
      const status = powerSupplyStatuses[statusKey] ?? 0;
      initialStates[0][0] = status === 1;
      initialStates[0][1] = status === 1;
      // console.log(
      //   `InputSlotPanel Slot ${slotNumber} Initial: powerSupplyId=${powerSupplyId}, ` +
      //     `statusKey=${statusKey}, status=${status}, ledStates[0]=${JSON.stringify(initialStates[0])}`,
      // );
    } else if (slotStatus !== 0 && !resetIndicators) {
      initialStates[1][0] = true;
    }
    return initialStates;
  });
  const [portStatuses, setPortStatuses] = useState({
    ethernet: false,
    optical1: false,
    optical2: false,
  });
  const [indicatorOpacity, setIndicatorOpacity] = useState(1);
  const [lastValidSlotStatus, setLastValidSlotStatus] = useState(slotStatus);

  // Update lastValidSlotStatus when slotStatus changes and is valid
  useEffect(() => {
    if (slotStatus !== 0 && !resetIndicators) {
      setLastValidSlotStatus(slotStatus);
    }
  }, [slotStatus, resetIndicators]);

  useEffect(() => {
    setLedStates((prevLedStates) => {
      const newStates = prevLedStates.map((row) => [...row]);

      if (type === 'powerSupply' && powerSupplyStatuses && powerSupplyId) {
        const statusKey = powerSupplyId === 'ps1' ? 'PS1Status' : 'PS2Status';
        const status = powerSupplyStatuses[statusKey] ?? 0;
        newStates[0][0] = status === 1;
        newStates[0][1] = status === 1; // Update second LED
        // console.log(
        //   `InputSlotPanel Slot ${slotNumber}: powerSupplyId=${powerSupplyId}, ` +
        //     `statusKey=${statusKey}, status=${status}, ledStates[0]=${JSON.stringify(newStates[0])}`,
        // );
      } else if (type === 'input-slot') {
        for (let i = 0; i < 16; i++) {
          newStates[0][i] = false; // SPR row
        }
        newStates[1][0] = slotStatus !== 0; // PWR LED

        for (let i = 0; i < 16; i++) {
          let statusIndex;
          if (slotNumber === 1 || slotNumber === 3) {
            statusIndex = i;
          } else if (slotNumber === 2 || slotNumber === 4) {
            statusIndex = 16 + i;
          } else if (slotNumber === 13 || slotNumber === 15) {
            statusIndex = 32 + i;
          } else if (slotNumber === 14 || slotNumber === 16) {
            statusIndex = 48 + i;
          }

          newStates[1][i + 1] =
            inputStatuses && inputStatuses[statusIndex] === 1;
        }
      } else if (type === 'readback-slot') {
        newStates[1][0] = slotStatus !== 0;

        for (let i = 0; i < 16; i++) {
          let statusIndex;
          if (slotNumber === 11) statusIndex = i;
          else if (slotNumber === 12) statusIndex = 16 + i;
          else if (slotNumber === 23) statusIndex = 32 + i;
          else if (slotNumber === 24) statusIndex = 48 + i;

          newStates[1][i + 1] =
            readbackStatuses && readbackStatuses[statusIndex] === 1;
        }
      } else if (type === 'output-slot') {
        newStates[1][0] = slotStatus !== 0;

        for (let i = 0; i < 16; i++) {
          let statusIndex;
          if (slotNumber === 9) statusIndex = i;
          else if (slotNumber === 10) statusIndex = 16 + i;
          else if (slotNumber === 21) statusIndex = 32 + i;
          else if (slotNumber === 22) statusIndex = 48 + i;

          newStates[0][i] = errorStatuses && errorStatuses[statusIndex] === 1;
          newStates[1][i + 1] =
            outputStatuses && outputStatuses[statusIndex] === 1;
        }
      } else if (type === 'cpu-slot') {
        const isMaster =
          slotNumber === 5
            ? (opticalStatuses?.master?.MCorSC ?? false)
            : (opticalStatuses?.slave?.MCorSC ?? false);

        newStates[0][0] =
          opticalStatuses?.master?.ServerORClient &&
          opticalStatuses?.slave?.ServerORClient; // S/C LED
        newStates[0][1] = !isMaster; // SC LED
        newStates[0][2] =
          slotNumber === 5
            ? (opticalStatuses?.master?.SNTP ?? false)
            : (opticalStatuses?.slave?.SNTP ?? false); // SNTP
        newStates[0][3] =
          slotNumber === 5
            ? (opticalStatuses?.master?.RASTA2 ?? false)
            : (opticalStatuses?.slave?.RASTA2 ?? false); // SPR2
        newStates[0][4] =
          slotNumber === 5
            ? (opticalStatuses?.master?.RASTA4 ?? false)
            : (opticalStatuses?.slave?.RASTA4 ?? false); // SPR4
        newStates[0][5] =
          slotNumber === 5
            ? (opticalStatuses?.master?.RASTA6 ?? false)
            : (opticalStatuses?.slave?.RASTA6 ?? false); // SPR6
        newStates[0][6] =
          slotNumber === 5
            ? (opticalStatuses?.master?.RASTA8 ?? false)
            : (opticalStatuses?.slave?.RASTA8 ?? false); // SPR8
        newStates[0][7] =
          slotNumber === 5
            ? (opticalStatuses?.master?.RASTA10 ?? false)
            : (opticalStatuses?.slave?.RASTA10 ?? false); // SPR10
        newStates[0][8] =
          slotNumber === 5
            ? (opticalStatuses?.master?.opt2 ?? false)
            : (opticalStatuses?.slave?.opt2 ?? false); // OPT2
        newStates[0][9] = false; // Unused

        newStates[1][0] = slotStatus !== 0; // PWR LED
        newStates[1][1] =
          slotNumber === 5
            ? (opticalStatuses?.master?.BoardReady ?? false)
            : (opticalStatuses?.slave?.BoardReady ?? false);
        newStates[1][2] = isMaster;
        newStates[1][3] =
          slotNumber === 5
            ? (opticalStatuses?.master?.Alarm ?? false)
            : (opticalStatuses?.slave?.Alarm ?? false);
        newStates[1][4] =
          slotNumber === 5
            ? (opticalStatuses?.master?.RASTA1 ?? false)
            : (opticalStatuses?.slave?.RASTA1 ?? false);
        newStates[1][5] =
          slotNumber === 5
            ? (opticalStatuses?.master?.RASTA3 ?? false)
            : (opticalStatuses?.slave?.RASTA3 ?? false); // SPR3
        newStates[1][6] =
          slotNumber === 5
            ? (opticalStatuses?.master?.RASTA5 ?? false)
            : (opticalStatuses?.slave?.RASTA5 ?? false); // SPR5
        newStates[1][7] =
          slotNumber === 5
            ? (opticalStatuses?.master?.RASTA7 ?? false)
            : (opticalStatuses?.slave?.RASTA7 ?? false); // SPR7
        newStates[1][8] =
          slotNumber === 5
            ? (opticalStatuses?.master?.RASTA9 ?? false)
            : (opticalStatuses?.slave?.RASTA9 ?? false); // SPR9
        newStates[1][9] =
          slotNumber === 5
            ? (opticalStatuses?.master?.opt1 ?? false)
            : (opticalStatuses?.slave?.opt1 ?? false); // OPT1
      }

      return newStates;
    });

    if (type === 'cpu-slot' && !resetIndicators) {
      setPortStatuses({
        ethernet: false,
        optical1:
          slotNumber === 5
            ? opticalStatuses?.master?.optical1 || false
            : opticalStatuses?.slave?.optical1 || false,
        optical2:
          slotNumber === 5
            ? opticalStatuses?.master?.optical2 || false
            : opticalStatuses?.slave?.optical2 || false,
      });
    } else if (!resetIndicators) {
      setPortStatuses({ ethernet: false, optical1: false, optical2: false });
    }

    setIndicatorOpacity(1);
  }, [
    slotNumber,
    inputStatuses,
    outputStatuses,
    errorStatuses,
    readbackStatuses,
    opticalStatuses,
    type,
    slotStatus,
    resetIndicators,
    powerSupplyStatuses, // Add to dependencies
    powerSupplyId, // Add to dependencies
  ]);

  const ledSize = 10;
  const ledSpacing = 2;
  const gridWidth = cols * (ledSize + ledSpacing) - ledSpacing;
  const gridHeight = rows * (ledSize + ledSpacing) - ledSpacing;

  let slotFill = '#ffffff';
  let slotStroke = '#4b5563';
  let slotLabel = label;
  let slotType = type;

  // Use lastValidSlotStatus when resetIndicators is true
  const parsedSlotStatus = resetIndicators ? lastValidSlotStatus : slotStatus;

  if (type === 'cpu-slot') {
    slotFill = '#ffffff';
    slotStroke = '#4b5563';
    slotLabel = label;
    slotType = type;
  } else if (parsedSlotStatus === 1 && type === 'input-slot') {
    slotFill = '#ffffff';
    slotStroke = '#4b5563';
    slotLabel = label;
    slotType = type;
  } else if (parsedSlotStatus === 2 && type === 'output-slot') {
    slotFill = '#ffffff';
    slotStroke = '#4b5563';
    slotLabel = label;
    slotType = type;
  } else if (parsedSlotStatus === 6 && type === 'readback-slot') {
    slotFill = '#ffffff';
    slotStroke = '#4b5563';
    slotLabel = label;
    slotType = type;
  } else if (parsedSlotStatus === 1 && type === 'output-slot') {
    slotFill = '#ffffff';
    slotStroke = '#ff0000';
    slotLabel = `${label} (Wrong Card)`;
    slotType = type;
  } else if (parsedSlotStatus === 2 && type === 'input-slot') {
    slotFill = '#ffffff';
    slotStroke = '#ff0000';
    slotLabel = `${label} (Wrong Card)`;
    slotType = type;
  } else if (type === 'powerSupply') {
    slotFill = '#ffffff';
    slotStroke = '#4b5563';
    slotLabel = label;
    slotType = type;
  } else {
    slotFill = '#d1d5db';
    slotType = 'empty';
    slotLabel = `Empty Slot`;
  }

  if (slotType === 'empty') {
    return (
      <svg
        width={width}
        height={panelHeight}
        viewBox={`0 0 ${width} ${panelHeight}`}
      >
        <rect
          x="4"
          y="4"
          width={width - 8}
          height={panelHeight - 8}
          fill={slotFill}
          stroke={slotStroke}
          strokeWidth="2"
          rx="2"
        />
        <text
          x={width / 2}
          y={panelHeight / 2}
          fontFamily="Arial"
          fontSize="12"
          fill="#666666"
          fontWeight="600"
          textAnchor="middle"
        >
          {slotLabel}
        </text>
      </svg>
    );
  }

  if (slotType === 'powerSupply') {
    return (
      <svg
        width={width}
        height={panelHeight}
        viewBox={`0 0 ${width} ${panelHeight}`}
      >
        <defs>
          <filter id="led-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow
              dx="0"
              dy="0"
              stdDeviation="4"
              floodColor="#00ff00"
              floodOpacity="0.5"
            />
          </filter>
        </defs>
        <rect
          x="4"
          y="4"
          width={width - 8}
          height={panelHeight - 8}
          fill={slotFill}
          stroke={slotStroke}
          strokeWidth="2"
          rx="2"
        />
        <text
          x={width / 2}
          y={panelHeight / 3 - 15}
          fontFamily="Arial"
          fontSize="12"
          fill="#ff0000"
          fontWeight="bold"
          textAnchor="middle"
        >
          FnMUX-CU-110V POWER SUPPLY
        </text>
        <g transform={`translate(${(width - 250) / 2}, ${panelHeight / 2})`}>
          {/* 5V Circular LED */}
          <g transform="translate(-60, 0)">
            <text
              x="25"
              y="20"
              fontFamily="Arial"
              fontSize="6"
              fill="#000000"
              textAnchor="middle"
            >
              5V
            </text>
            <circle
              cx="25"
              cy="30"
              r="5"
              fill="#333333" // Inactive (off)
              stroke="#000000"
              strokeWidth="1"
              title="Inactive"
            />
          </g>
          {/* 12V Circular LED */}
          <g transform="translate(-30, 0)">
            <text
              x="25"
              y="20"
              fontFamily="Arial"
              fontSize="6"
              fill="#000000"
              textAnchor="middle"
            >
              12V
            </text>
            <circle
              cx="25"
              cy="30"
              r="5"
              fill="#333333" // Inactive (off)
              stroke="#000000"
              strokeWidth="1"
              title="Inactive"
            />
          </g>
          {/* First LED */}
          <g>
            <text
              x="45"
              y="-10"
              fontFamily="Arial"
              fontSize="6"
              fill="#000000"
              textAnchor="middle"
              fontWeight="bold"
            >
              <tspan x="45" dy="0">
                12 VDC
              </tspan>
              <tspan x="45" dy="10">
                +VE +VE -VE -VE
              </tspan>
            </text>
            <rect
              x="15"
              y="10"
              width="90"
              height="30"
              fill={ledStates[0][0] ? '#00ff00' : '#333333'}
              stroke="#000000"
              strokeWidth="1"
              rx="2"
              filter={ledStates[0][0] ? 'url(#led-glow)' : 'none'}
              title={ledStates[0][0] ? 'Active' : 'Inactive'}
            />
          </g>
          {/* Second LED */}
          <g transform="translate(100, 0)">
            <text
              x="45"
              y="-10"
              fontFamily="Arial"
              fontSize="6"
              fill="#00000"
              textAnchor="middle"
              fontWeight="bold"
            >
              <tspan x="90" dy="0">
                110V DC
              </tspan>
              <tspan x="90" dy="10">
                +VE -VE
              </tspan>
            </text>
            <rect
              x="50"
              y="10"
              width="90"
              height="30"
              fill={ledStates[0][1] ? '#00ff00' : '#333333'}
              stroke="#000000"
              strokeWidth="1"
              rx="2"
              filter={ledStates[0][1] ? 'url(#led-glow)' : 'none'}
              title={ledStates[0][1] ? 'Active' : 'Inactive'}
            />
          </g>
        </g>
      </svg>
    );
  }

  let labelLine1 = '';
  let labelLine2 = '';
  if (slotLabel && slotLabel !== '') {
    const splitIndex = slotLabel.indexOf('Digital') + 'Digital'.length;
    if (splitIndex !== -1 && splitIndex < slotLabel.length) {
      labelLine1 = slotLabel.substring(0, splitIndex).trim();
      labelLine2 = slotLabel.substring(splitIndex).trim();
    } else {
      labelLine1 = slotLabel;
      labelLine2 = '';
    }
  }

  const ConsolePort3D = () => (
    <svg width="50" height="40" viewBox="15 -30 200 180">
      <g transform="translate(0, -40)">
        <rect
          x="20"
          y="30"
          width="160"
          height="100"
          rx="10"
          ry="10"
          fill="#555"
        />
        <g transform="translate(84, 70) rotate(180, 40, 40)">
          <BsEthernetIcon size={130} color="#000000" />
        </g>
        <path d="M20,30 L180,30 L170,40 L30,40 Z" fill="rgba(0,0,0,0.25)" />
        {(nodeId === 'MAIN-3' || nodeId === 'MAIN-9') && (
          <>
            <rect
              x="50"
              y="5"
              width="100"
              height="12"
              fill="#ffffff"
              opacity="0.8"
            />
            <text
              x="100"
              y="25"
              fontFamily="Arial"
              fontSize="20"
              fill="#000000"
              fontWeight="600"
              textAnchor="middle"
            >
              115200,8,N,1
            </text>
            <text
              x="100"
              y="154"
              fontFamily="Arial"
              fontSize="25"
              fill="#000000"
              fontWeight="600"
              textAnchor="middle"
            >
              CONSOLE
            </text>
          </>
        )}
      </g>
    </svg>
  );

  const EthernetPort3D = () => {
    const isActive = portStatuses.ethernet;
    return (
      <svg width="50" height="40" viewBox="0 0 220 220">
        <defs>
          <linearGradient id="portBody" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#444" />
            <stop offset="100%" stopColor="#222" />
          </linearGradient>
        </defs>
        <g transform="translate(10, 20)">
          <rect
            x="10"
            y="20"
            width="180"
            height="120"
            rx="10"
            ry="10"
            fill="url(#portBody)"
            stroke="#000"
            strokeWidth="2"
          />
          <g transform="translate(39, 23) scale(0.25)">
            <FaEthernetIcon size={490} color="#000000" />
          </g>
          <path d="M10,20 L190,20 L180,30 L20,30 Z" fill="rgba(0,0,0,0.25)" />
          {(nodeId === 'MAIN-3' || nodeId === 'MAIN-9') && (
            <>
              <rect
                x="50"
                y="0"
                width="100"
                height="12"
                fill="#ffffff"
                opacity="0.8"
              />
              <text
                x="35"
                y="10"
                fontFamily="Arial"
                fontSize="25"
                fill="#000000"
                fontWeight="600"
                textAnchor="middle"
              >
                1000Mbps
              </text>
              <text
                x="175"
                y="10"
                fontFamily="Arial"
                fontSize="25"
                fill="#000000"
                fontWeight="600"
                textAnchor="middle"
              >
                100Mbps
              </text>
              <text
                x="100"
                y="170"
                fontFamily="Arial"
                fontSize="28"
                fill="#000000"
                fontWeight="600"
                textAnchor="middle"
              >
                ETHERNET
              </text>
            </>
          )}
        </g>
      </svg>
    );
  };

  const OpticalPort3D = ({ portId }) => {
    const isActive =
      portId === 'optical1' ? portStatuses.optical1 : portStatuses.optical2;
    return (
      <svg width="55" height="50" viewBox="0 30 220 170">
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
          <rect
            x="10"
            y="20"
            width="180"
            height="80"
            rx="8"
            ry="8"
            fill="url(#opticBody)"
            stroke="#222"
            strokeWidth="2"
          />
          <rect
            x="50"
            y="40"
            width="100"
            height="40"
            rx="5"
            ry="5"
            fill="url(#opticSlot)"
            stroke="#999"
            strokeWidth="2"
          />
          <line
            x1="50"
            y1="40"
            x2="150"
            y2="40"
            stroke="#666"
            strokeWidth="1"
          />
          <line
            x1="50"
            y1="80"
            x2="150"
            y2="80"
            stroke="#222"
            strokeWidth="1"
          />
          <circle
            cx="75"
            cy="60"
            r="9"
            fill={isActive ? '#00ff00' : '#ff0000'}
            stroke="#ccc"
            strokeWidth="1"
          />
          <circle
            cx="125"
            cy="60"
            r="9"
            fill={isActive ? '#00ff00' : '#ff0000'}
            stroke="#ccc"
            strokeWidth="1"
          />
          {(nodeId === 'MAIN-3' || nodeId === 'MAIN-9') && (
            <text
              x="100"
              y="130"
              fontFamily="Arial"
              fontSize="28"
              fill="#000"
              fontWeight="600"
              textAnchor="middle"
            >
              {portId === 'optical1' ? 'OPTICAL1' : 'OPTICAL2'}
            </text>
          )}
        </g>
      </svg>
    );
  };

  return (
    <svg
      width={width}
      height={panelHeight}
      viewBox={`0 0 ${width} ${panelHeight}`}
    >
      <rect
        x="4"
        y="4"
        width={width - 8}
        height={panelHeight - 8}
        fill={slotFill}
        stroke={slotStroke}
        strokeWidth="2"
        rx="2"
      />
      {/* <text
        x={width - 20}
        y="16"
        fontFamily="Arial"
        fontSize="10"
        fill="#000000"
        fontWeight="600"
        textAnchor="end"
      >
        Slot {slotNumber}
      </text> */}
      <g
        transform={`translate(${8 + cols * (ledSize + ledSpacing) + 60}, ${(panelHeight - 20) / 2})`}
      >
        {labelLine1 && (
          <text
            x="0"
            y="0"
            fontFamily="Arial"
            fontSize="8"
            fill="#dc2626"
            fontWeight="600"
          >
            {labelLine1}
          </text>
        )}
        {labelLine2 && (
          <text
            x="0"
            y="10"
            fontFamily="Arial"
            fontSize="8"
            fill="#dc2626"
            fontWeight="600"
          >
            {labelLine2}
          </text>
        )}
        <text
          x={width - 50}
          y="0"
          fontFamily="Arial"
          fontSize="8"
          fill="#2563eb"
          fontWeight="600"
          textAnchor="end"
        >
          {nodeId}
        </text>
      </g>
      <g transform="translate(28, 0)">
        {type === 'cpu-slot' ? (
          <>
            <g
              transform={`translate(0, ${(panelHeight - gridHeight - 20) / 2 + 10})`}
            >
              {ledStates.map((row, rowIndex) => (
                <g
                  key={`row-${rowIndex}`}
                  transform={`translate(0, ${rowIndex * (ledSize + ledSpacing)})`}
                >
                  {rowIndex === 1 && (
                    <g
                      transform={`translate(${-1 * (ledSize + ledSpacing)}, 0)`}
                    >
                      <text
                        x={ledSize / 2}
                        y={16}
                        fontFamily="Arial"
                        fontSize="6"
                        fill="#000000"
                        textAnchor="middle"
                      >
                        PWR
                      </text>
                      <SVGLED
                        isOn={ledStates[1][0]}
                        size={ledSize}
                        opacity={indicatorOpacity}
                        isInputSlot={false} // PWR LED: gray when off
                      />
                    </g>
                  )}
                  {row.map((isOn, colIndex) => (
                    <g
                      key={`led-${rowIndex}-${colIndex}`}
                      transform={`translate(${colIndex * (ledSize + ledSpacing)}, 0)`}
                    >
                      {rowIndex === 0 && colIndex < 9 && (
                        <text
                          x={ledSize / 2}
                          y={-2}
                          fontFamily="Arial"
                          fontSize="6"
                          fill="#000000"
                          textAnchor="end"
                          transform={`rotate(-45, ${ledSize / -9}, -13)`}
                        >
                          {colIndex === 0
                            ? 'S/C'
                            : colIndex === 1
                              ? 'SC'
                              : colIndex === 2
                                ? 'SNTP'
                                : colIndex === 3
                                  ? 'SPR2'
                                  : colIndex === 4
                                    ? 'SPR4'
                                    : colIndex === 5
                                      ? 'SPR6'
                                      : colIndex === 6
                                        ? 'SPR8'
                                        : colIndex === 7
                                          ? 'SPR10'
                                          : 'OPT2'}
                        </text>
                      )}
                      {rowIndex === 1 && colIndex < 9 && (
                        <text
                          x={ledSize / 2}
                          y={16}
                          fontFamily="Arial"
                          fontSize="6"
                          fill="#000000"
                          textAnchor="end"
                          transform={`rotate(-45, ${ledSize / 2}, 11)`}
                        >
                          {colIndex === 0
                            ? 'BR'
                            : colIndex === 1
                              ? 'MC'
                              : colIndex === 2
                                ? 'ALM'
                                : colIndex === 3
                                  ? 'SPR1'
                                  : colIndex === 4
                                    ? 'SPR3'
                                    : colIndex === 5
                                      ? 'SPR5'
                                      : colIndex === 6
                                        ? 'SPR7'
                                        : colIndex === 7
                                          ? 'SPR9'
                                          : 'OPT1'}
                        </text>
                      )}
                      {(rowIndex === 0 && colIndex < 9) ||
                      (rowIndex === 1 && colIndex < 9) ? (
                        <SVGLED
                          isOn={
                            rowIndex === 1 ? ledStates[1][colIndex + 1] : isOn
                          }
                          size={ledSize}
                          opacity={indicatorOpacity}
                          blinking={
                            (rowIndex === 0 && colIndex === 4) ||
                            (rowIndex === 1 && colIndex === 4)
                          }
                          isInputSlot={false} // CPU LEDs: gray when off
                        />
                      ) : null}
                    </g>
                  ))}
                </g>
              ))}
            </g>
            {/* {(nodeId === 'MAIN-3' || nodeId === 'MAIN-9') && (
              <g transform={`translate(65, ${(panelHeight - 20) / 1.5})`}>
                <text
                  x="0"
                  y="0"
                  fontFamily="Arial"
                  fontSize="8"
                  fill="#dc2626"
                  fontWeight="600"
                >
                  FNMUX CONTROLLER
                </text>
                <text
                  x="0"
                  y="10"
                  fontFamily="Arial"
                  fontSize="8"
                  fill="#dc2626"
                  fontWeight="600"
                >
                  {nodeId === 'MAIN-3' ? 'CARD MASTER' : 'CARD SLAVE'}
                </text>
              </g>
            )} */}
            {(slotNumber === 5 || slotNumber === 6) && (
              <>
                <g transform="translate(159, 17)">
                  <ConsolePort3D />
                </g>
                <g transform="translate(199, 15)">
                  <EthernetPort3D />
                </g>
                <g transform="translate(245, 17)">
                  <OpticalPort3D portId="optical1" />
                </g>
                <g transform="translate(300, 17)">
                  <OpticalPort3D portId="optical2" />
                </g>
                <g transform="translate(272.5, 10)">
                  <text
                    x="30"
                    y="10"
                    fontFamily="Arial"
                    fontSize="6"
                    fill="#000000"
                    fontWeight="600"
                    textAnchor="middle"
                  >
                    ----------Network Ports----------
                  </text>
                </g>
              </>
            )}
          </>
        ) : (
          <>
            <g
              transform={`translate(0, ${(panelHeight - gridHeight - 20) / 2 + 7})`}
            >
              {ledStates.map((row, rowIndex) => (
                <g
                  key={`row-${rowIndex}`}
                  transform={`translate(0, ${rowIndex * (ledSize + ledSpacing)})`}
                >
                  {rowIndex === 1 && (
                    <g
                      transform={`translate(${-1 * (ledSize + ledSpacing) - 5}, 0)`}
                    >
                      {(slotNumber === 1 ||
                        slotNumber === 2 ||
                        slotNumber === 3 ||
                        slotNumber === 4 ||
                        slotNumber === 9 ||
                        slotNumber === 10 ||
                        slotNumber === 11 ||
                        slotNumber === 12 ||
                        slotNumber === 13 ||
                        slotNumber === 14 ||
                        slotNumber === 15 ||
                        slotNumber === 16 ||
                        slotNumber === 21 ||
                        slotNumber === 22 ||
                        slotNumber === 23 ||
                        slotNumber === 24) && (
                        <text
                          x={ledSize + ledSpacing + 3}
                          y="16"
                          fontFamily="Arial"
                          fontSize="6"
                          fill="#000000"
                          textAnchor="start"
                        >
                          {slotNumber === 1 || slotNumber === 3
                            ? '-------------------------Input signal status 1 to 16-------------------------'
                            : slotNumber === 2 || slotNumber === 4
                              ? '-------------------------Input signal status 17 to 32-------------------------'
                              : slotNumber === 3 || slotNumber === 15
                                ? '-------------------------Input signal status 33 to 48-------------------------'
                                : slotNumber === 4 || slotNumber === 16
                                  ? '-------------------------Input signal status 49 to 64-------------------------'
                                  : slotNumber === 9
                                    ? '----------------------Output signal status 1 to 16---------------------------'
                                    : slotNumber === 10
                                      ? '-------------------------Output signal status 17 to 32-------------------------'
                                      : slotNumber === 11
                                        ? '-------------------------Readback signal status 1 to 16--------------------'
                                        : slotNumber === 12
                                          ? '-------------------------Readback signal status 17 to 32--------------------'
                                          : slotNumber === 21
                                            ? '-------------------------Output signal status 33 to 48-------------------------'
                                            : slotNumber === 22
                                              ? '-------------------------Output signal status 49 to 64-------------------------'
                                              : slotNumber === 23
                                                ? '-------------------------Readback signal status 33 to 48--------------------'
                                                : '-------------------------Readback signal status 49 to 64--------------------'}
                        </text>
                      )}
                      <text
                        x={ledSize / 2}
                        y={16}
                        fontFamily="Arial"
                        fontSize="6"
                        fill="#000000"
                        textAnchor="middle"
                      >
                        PWR
                      </text>
                      <SVGLED
                        isOn={ledStates[1][0]}
                        size={ledSize}
                        opacity={indicatorOpacity}
                        color="green"
                      />
                    </g>
                  )}
                  {rowIndex === 0
                    ? row.slice(0, 16).map((isOn, colIndex) => {
                        const ledNumber = startNumber + colIndex;
                        return (
                          <g
                            key={`led-${rowIndex}-${colIndex}`}
                            transform={`translate(${colIndex * (ledSize + ledSpacing)}, 0)`}
                          >
                            {(slotNumber === 1 ||
                              slotNumber === 2 ||
                              slotNumber === 3 ||
                              slotNumber === 4 ||
                              slotNumber === 9 ||
                              slotNumber === 10 ||
                              slotNumber === 11 ||
                              slotNumber === 12 ||
                              slotNumber === 13 ||
                              slotNumber === 14 ||
                              slotNumber === 15 ||
                              slotNumber === 16 ||
                              slotNumber === 21 ||
                              slotNumber === 22 ||
                              slotNumber === 23 ||
                              slotNumber === 24) && (
                              <text
                                x={ledSize / 2}
                                y={-2}
                                fontFamily="Arial"
                                fontSize="6"
                                fill="#000000"
                                textAnchor="middle"
                              >
                                {ledNumber}
                              </text>
                            )}
                            <SVGLED
                              isOn={isOn}
                              size={ledSize}
                              opacity={indicatorOpacity}
                              color={type === 'output-slot' ? 'red' : 'green'}
                            />
                          </g>
                        );
                      })
                    : row.slice(1, 17).map((isOn, colIndex) => (
                        <g
                          key={`led-${rowIndex}-${colIndex + 1}`}
                          transform={`translate(${colIndex * (ledSize + ledSpacing)}, 0)`}
                        >
                          <SVGLED
                            isOn={isOn}
                            size={ledSize}
                            opacity={indicatorOpacity}
                            color="green"
                          />
                        </g>
                      ))}
                  {(slotNumber === 1 ||
                    slotNumber === 2 ||
                    slotNumber === 3 ||
                    slotNumber === 4 ||
                    slotNumber === 9 ||
                    slotNumber === 10 ||
                    slotNumber === 11 ||
                    slotNumber === 12 ||
                    slotNumber === 13 ||
                    slotNumber === 14 ||
                    slotNumber === 15 ||
                    slotNumber === 16 ||
                    slotNumber === 21 ||
                    slotNumber === 22 ||
                    slotNumber === 23 ||
                    slotNumber === 24) && (
                    <g
                      transform={`translate(${16 * (ledSize + ledSpacing)}, 0)`}
                    >
                      {rowIndex === 0 && (
                        <text
                          x={ledSize / 1.3}
                          y="7"
                          fontFamily="Arial"
                          fontSize="6"
                          fill="#000000"
                          textAnchor="middle"
                        >
                          {type === 'output-slot' ? 'ERROR' : 'SPR'}
                        </text>
                      )}
                      {rowIndex === 1 && (
                        <text
                          x={ledSize / 2}
                          y="7"
                          fontFamily="Arial"
                          fontSize="6"
                          fill="#000000"
                          textAnchor="middle"
                        >
                          ON
                        </text>
                      )}
                    </g>
                  )}
                </g>
              ))}
            </g>
          </>
        )}
      </g>
    </svg>
  );
};
// InputSlotGroup Component
const InputSlotGroup = ({
  x,
  y,
  slots,
  slotStatuses,
  inputStatuses,
  outputStatuses,
  errorStatuses,
  readbackStatuses,
  opticalStatuses,
  powerSupplyStatuses, // Add new prop

  resetIndicators,
  activeTab,
}) => {
  const panelWidth = 390;

  if (!Array.isArray(slots) || slots.length < 2 || !slots[0] || !slots[1]) {
    console.error('Invalid slots prop in InputSlotGroup:', slots);
    return (
      <g transform={`translate(${x}, ${y})`}>
        <rect
          x="5"
          y="5"
          width={panelWidth * 2 + 5}
          height={63}
          fill="#ffebee"
          stroke="#ef5350"
          strokeWidth="1"
          rx="2"
        />
        <text
          x={panelWidth}
          y="35"
          fontFamily="Arial"
          fontSize="12"
          fill="#ef5350"
          textAnchor="middle"
        >
          Error: Invalid slot configuration
        </text>
      </g>
    );
  }

  const [leftSlot, rightSlot] = slots;

  const getSlotStatusIndex = (slotNumber) => {
    const slotMap = {
      1: 0,
      2: 1,
      3: 2,
      4: 3,
      9: 4,
      10: 5,
      11: 6,
      12: 7,
      13: 8,
      14: 9,
      15: 10,
      16: 11,
      21: 12,
      22: 13,
      23: 14,
      24: 15,
    };
    const index = slotMap[slotNumber];
    // console.log(
    //   `Slot ${slotNumber} mapped to index ${index}, status: ${slotStatuses[index]}`,
    // ); // Debug log
    return slotMap[slotNumber] !== undefined
      ? slotStatuses[slotMap[slotNumber]]
      : undefined;
  };

  return (
    <g transform={`translate(${x}, ${y})`}>
      <g transform="translate(5, 5)">
        <InputSlotPanel
          size={leftSlot.size}
          label={leftSlot.label}
          nodeId={leftSlot.nodeId}
          width={panelWidth}
          height={leftSlot.height || 63} // Use slot-specific height or default to 63
          position="left"
          startNumber={leftSlot.startNumber}
          slotNumber={leftSlot.slotNumber}
          type={leftSlot.type}
          slotStatus={getSlotStatusIndex(leftSlot.slotNumber)}
          inputStatuses={inputStatuses}
          outputStatuses={outputStatuses}
          errorStatuses={errorStatuses}
          readbackStatuses={readbackStatuses}
          opticalStatuses={opticalStatuses}
          powerSupplyStatuses={powerSupplyStatuses} // Pass new prop
          powerSupplyId={leftSlot.powerSupplyId} // Pass new prop
          resetIndicators={resetIndicators}
          activeTab={activeTab}
        />
      </g>
      <g transform="translate(400, 5)">
        <InputSlotPanel
          size={rightSlot.size}
          label={rightSlot.label}
          nodeId={rightSlot.nodeId}
          width={panelWidth}
          height={rightSlot.height || 63} // Use slot-specific height or default to 63
          position="right"
          startNumber={rightSlot.startNumber}
          slotNumber={rightSlot.slotNumber}
          type={rightSlot.type}
          slotStatus={getSlotStatusIndex(rightSlot.slotNumber)}
          inputStatuses={inputStatuses}
          outputStatuses={outputStatuses}
          errorStatuses={errorStatuses}
          readbackStatuses={readbackStatuses}
          opticalStatuses={opticalStatuses}
          powerSupplyStatuses={powerSupplyStatuses} // Pass new prop
          powerSupplyId={rightSlot.powerSupplyId} // Pass new prop
          resetIndicators={resetIndicators}
          activeTab={activeTab}
        />
      </g>
    </g>
  );
};

// Rack Component
const Rack = ({
  title,
  slotGroups,
  yOffset,
  rackLabel,
  powerSupplyIds,
  slotStatuses,
  inputStatuses,
  outputStatuses,
  errorStatuses,
  readbackStatuses,
  opticalStatuses,
  powerSupplyStatuses,
  resetIndicators,
  activeTab,
}) => {
  const totalGroups = 6;
  const paddedSlotGroups = [...slotGroups];
  while (paddedSlotGroups.length < totalGroups) {
    paddedSlotGroups.push([
      {
        slotNumber: 0,
        type: 'empty',
        size: 'medium',
        label: 'Empty Slot',
        nodeId: `${title}-EMPTY-${paddedSlotGroups.length * 2 + 1}`,
        startNumber: 1,
      },
      {
        slotNumber: 0,
        type: 'empty',
        size: 'medium',
        label: 'Empty Slot',
        nodeId: `${title}-EMPTY-${paddedSlotGroups.length * 2 + 2}`,
        startNumber: 1,
      },
    ]);
  }

  // Adjust Y positions for activeTab === 4 to account for larger slots 7 and 8
  const slotGroupYPositions =
    activeTab === 4
      ? [20, 90, 160, 230, 370, 470] // Adjusted for slot 7 (80px) and slot 8 (100px)
      : [20, 90, 160, 230, 300, 370];
  // Determine if this is the Sub Rack or if we should show empty power supply panels
  const isSubRack = title === 'Sub Rack' || rackLabel === 'SUB RACK';
  const showEmptyPowerSupplies = isSubRack || activeTab !== 4;

  return (
    <g transform={`translate(20, ${yOffset})`}>
      <text
        x="620"
        y="30"
        fontFamily="monospace"
        fontSize="24"
        fill="#333333"
        textAnchor="middle"
        fontWeight="bold"
      >
        {title}
      </text>
      <g transform="translate(0, 50)">
        <rect
          x="20"
          y="10"
          width="1100"
          height="440"
          fill="#f5f5f5"
          stroke="#000"
          strokeWidth="2"
        />
        <rect
          x="20"
          y="10"
          width="20"
          height="440"
          fill="#e0e0e0"
          stroke="#000"
          strokeWidth="1"
        />
        <rect
          x="1100"
          y="10"
          width="20"
          height="440"
          fill="#e0e0e0"
          stroke="#000"
          strokeWidth="1"
        />
        <PatternGrid x="20" y="10" width="20" height="440" />
        <PatternGrid x="1100" y="10" width="20" height="440" />
        <circle cx="30" cy="45" r="5" fill="#000" />
        <circle cx="30" cy="115" r="5" fill="#000" />
        <circle cx="30" cy="185" r="5" fill="#000" />
        <circle cx="30" cy="255" r="5" fill="#000" />
        <circle cx="30" cy="325" r="5" fill="#000" />
        <circle cx="30" cy="395" r="5" fill="#000" />
        <circle cx="1110" cy="45" r="5" fill="#000" />
        <circle cx="1110" cy="115" r="5" fill="#000" />
        <circle cx="1110" cy="185" r="5" fill="#000" />
        <circle cx="1110" cy="255" r="5" fill="#000" />
        <circle cx="1110" cy="325" r="5" fill="#000" />
        <circle cx="1110" cy="395" r="5" fill="#000" />
        <rect
          x="50"
          y="15"
          width="160"
          height="433"
          fill="none"
          stroke="#000"
          strokeWidth="1"
          rx="4"
        />
        {/* Power Supply Panels */}
        {showEmptyPowerSupplies ? (
          <>
            {/* Empty Panel for PS1 (small) */}
            <svg x="55" y="17" width={150} height={130} viewBox="0 0 150 130">
              <rect
                x="2"
                y="2"
                width="146"
                height="126"
                fill="#d1d5db"
                stroke="#4b5563"
                strokeWidth="2"
                rx="4"
              />
            </svg>
            {/* Empty Panel for PS2 (large) */}
            <svg x="55" y="153" width={150} height={150} viewBox="0 0 150 150">
              <rect
                x="2"
                y="2"
                width="146"
                height="146"
                fill="#d1d5db"
                stroke="#4b5563"
                strokeWidth="2"
                rx="4"
              />
            </svg>
            {/* Empty Panel for PS3 (medium) */}
            <svg x="55" y="308" width={150} height={130} viewBox="0 0 150 130">
              <rect
                x="2"
                y="2"
                width="146"
                height="126"
                fill="#d1d5db"
                stroke="#4b5563"
                strokeWidth="2"
                rx="4"
              />
            </svg>
          </>
        ) : (
          <>
            {/* Main Rack: Use PowerSupplyPanel for Tab 5 */}
            {/* <PowerSupplyPanel
              x="55"
              y="17"
              size="small"
              id={powerSupplyIds[0]}
              powerSupplyStatuses={powerSupplyStatuses}
              activeTab={activeTab}
            /> */}
            <PowerSupplyPanel
              x="55"
              y="20"
              size="large"
              id={powerSupplyIds[1]}
              powerSupplyStatuses={powerSupplyStatuses}
              activeTab={activeTab}
            />
            {/* <PowerSupplyPanel
              x="55"
              y="308"
              size="medium"
              id={powerSupplyIds[2]}
              powerSupplyStatuses={powerSupplyStatuses}
              activeTab={activeTab}
            /> */}
          </>
        )}
        {paddedSlotGroups.map((slots, index) => (
          <InputSlotGroup
            key={`slot-group-${index}`}
            x="250"
            y={slotGroupYPositions[index]}
            slots={slots}
            slotStatuses={slotStatuses}
            inputStatuses={inputStatuses}
            outputStatuses={outputStatuses}
            errorStatuses={errorStatuses}
            readbackStatuses={readbackStatuses}
            opticalStatuses={opticalStatuses}
            powerSupplyStatuses={powerSupplyStatuses} // Pass new prop
            resetIndicators={resetIndicators}
            activeTab={activeTab}
          />
        ))}
        <text
          x="1135"
          y="210"
          fontFamily="Arial"
          fontSize="16"
          fontWeight="bold"
          textAnchor="middle"
          transform="rotate(90, 1135, 210)"
        >
          {rackLabel}
        </text>
      </g>
    </g>
  );
};

// ServerRack Component
const ServerRack = ({
  slotStatuses,
  inputStatuses,
  outputStatuses,
  errorStatuses,
  readbackStatuses,
  opticalStatuses,
  powerSupplyStatuses,
  resetIndicators,
  activeTab,
}) => {
  const baseSlotConfig = [
    {
      slotNumber: 1,
      type: 'input-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Input Card Slot 1',
      nodeId: 'MAIN-1',
      startNumber: 1,
    },
    {
      slotNumber: 2,
      type: 'input-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Input Card Slot 2',
      nodeId: 'MAIN-7',
      startNumber: 17,
    },
    {
      slotNumber: 3,
      type: 'input-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Input Card Slot 3',
      nodeId: 'MAIN-2',
      startNumber: 1,
    },
    {
      slotNumber: 4,
      type: 'input-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Input Card Slot 4',
      nodeId: 'MAIN-8',
      startNumber: 17,
    },
    {
      slotNumber: 5,
      type: 'cpu-slot',
      size: 'medium',
      label: '',
      nodeId: 'MAIN-3',
      startNumber: 1,
    },
    {
      slotNumber: 6,
      type: 'cpu-slot',
      size: 'medium',
      label: '',
      nodeId: 'MAIN-9',
      startNumber: 1,
    },
    {
      slotNumber: 7,
      type: 'empty',
      size: 'medium',
      label: 'Dummy Slot 7',
      nodeId: 'MAIN-4',
      startNumber: 1,
    },
    {
      slotNumber: 8,
      type: 'empty',
      size: 'medium',
      label: 'Dummy Slot 8',
      nodeId: 'MAIN-10',
      startNumber: 1,
    },
    {
      slotNumber: 9,
      type: 'output-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Output Card Slot 9',
      nodeId: 'MAIN-5',
      startNumber: 1,
    },
    {
      slotNumber: 10,
      type: 'output-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Output Card Slot 10',
      nodeId: 'MAIN-11',
      startNumber: 17,
    },
    {
      slotNumber: 11,
      type: 'readback-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Readback Card Slot 11',
      nodeId: 'MAIN-6',
      startNumber: 1,
    },
    {
      slotNumber: 12,
      type: 'readback-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Readback Card Slot 12',
      nodeId: 'MAIN-12',
      startNumber: 17,
    },
    {
      slotNumber: 13,
      type: 'input-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Input Card Slot 13',
      nodeId: 'SUB-1',
      startNumber: 33,
    },
    {
      slotNumber: 14,
      type: 'input-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Input Card Slot 14',
      nodeId: 'SUB-7',
      startNumber: 49,
    },
    {
      slotNumber: 15,
      type: 'input-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Input Card Slot 15',
      nodeId: 'SUB-2',
      startNumber: 33,
    },
    {
      slotNumber: 16,
      type: 'input-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Input Card Slot 16',
      nodeId: 'SUB-8',
      startNumber: 49,
    },
    {
      slotNumber: 17,
      type: 'empty',
      size: 'medium',
      label: 'Empty Slot 17',
      nodeId: 'SUB-3',
      startNumber: 1,
    },
    {
      slotNumber: 18,
      type: 'empty',
      size: 'medium',
      label: 'Empty Slot 18',
      nodeId: 'SUB-9',
      startNumber: 1,
    },
    {
      slotNumber: 19,
      type: 'empty',
      size: 'medium',
      label: 'Empty Slot 19',
      nodeId: 'SUB-4',
      startNumber: 1,
    },
    {
      slotNumber: 20,
      type: 'empty',
      size: 'medium',
      label: 'Empty Slot 20',
      nodeId: 'SUB-10',
      startNumber: 1,
    },
    {
      slotNumber: 21,
      type: 'output-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Output Card Slot 21',
      nodeId: 'SUB-5',
      startNumber: 33,
    },
    {
      slotNumber: 22,
      type: 'output-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Output Card Slot 22',
      nodeId: 'SUB-11',
      startNumber: 49,
    },
    {
      slotNumber: 23,
      type: 'readback-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Readback Card Slot 23',
      nodeId: 'SUB-6',
      startNumber: 33,
    },
    {
      slotNumber: 24,
      type: 'readback-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Readback Card Slot 24',
      nodeId: 'SUB-12',
      startNumber: 49,
    },
  ];

  // Define slot labels for each tab
  const slotLabels = {
    1: {
      0: 'FNMUX 16 Port Digital Input Card Slot 1',
      1: 'FNMUX 16 Port Digital Input Card Slot 17',
      2: 'FNMUX 16 Port Digital Input Card Slot 33',
      3: 'FNMUX 16 Port Digital Input Card Slot 49',
    },
    2: {
      0: 'FNMUX 16 Port Digital Input Card Slot 2',
      1: 'FNMUX 16 Port Digital Input Card Slot 18',
      2: 'FNMUX 16 Port Digital Input Card Slot 34',
      3: 'FNMUX 16 Port Digital Input Card Slot 50',
    },
    3: {
      0: 'FNMUX 16 Port Digital Input Card Slot 3',
      1: 'FNMUX 16 Port Digital Input Card Slot 19',
      2: 'FNMUX 16 Port Digital Input Card Slot 35',
      3: 'FNMUX 16 Port Digital Input Card Slot 51',
    },
    4: {
      0: 'FNMUX 16 Port Digital Input Card Slot 4',
      1: 'FNMUX 16 Port Digital Input Card Slot 20',
      2: 'FNMUX 16 Port Digital Input Card Slot 36',
      3: 'FNMUX 16 Port Digital Input Card Slot 52',
    },
    9: {
      0: 'FNMUX 16 Port Digital Output Card Slot 5',
      1: 'FNMUX 16 Port Digital Output Card Slot 21',
      2: 'FNMUX 16 Port Digital Output Card Slot 37',
      3: 'FNMUX 16 Port Digital Output Card Slot 53',
    },
    10: {
      0: 'FNMUX 16 Port Digital Output Card Slot 6',
      1: 'FNMUX 16 Port Digital Output Card Slot 22',
      2: 'FNMUX 16 Port Digital Output Card Slot 38',
      3: 'FNMUX 16 Port Digital Output Card Slot 54',
    },
    11: {
      0: 'FNMUX 16 Port Digital Readback Card Slot 7',
      1: 'FNMUX 16 Port Digital Readback Card Slot 23',
      2: 'FNMUX 16 Port Digital Readback Card Slot 39',
      3: 'FNMUX 16 Port Digital Readback Card Slot 55',
    },
    12: {
      0: 'FNMUX 16 Port Digital Readback Card Slot 8',
      1: 'FNMUX 16 Port Digital Readback Card Slot 24',
      2: 'FNMUX 16 Port Digital Readback Card Slot 40',
      3: 'FNMUX 16 Port Digital Readback Card Slot 56',
    },
    13: {
      0: 'FNMUX 16 Port Digital Input Card Slot 9',
      1: 'FNMUX 16 Port Digital Input Card Slot 25',
      2: 'FNMUX 16 Port Digital Input Card Slot 41',
      3: 'FNMUX 16 Port Digital Input Card Slot 57',
    },
    14: {
      0: 'FNMUX 16 Port Digital Input Card Slot 10',
      1: 'FNMUX 16 Port Digital Input Card Slot 26',
      2: 'FNMUX 16 Port Digital Input Card Slot 42',
      3: 'FNMUX 16 Port Digital Input Card Slot 58',
    },
    15: {
      0: 'FNMUX 16 Port Digital Input Card Slot 11',
      1: 'FNMUX 16 Port Digital Input Card Slot 27',
      2: 'FNMUX 16 Port Digital Input Card Slot 43',
      3: 'FNMUX 16 Port Digital Input Card Slot 59',
    },
    16: {
      0: 'FNMUX 16 Port Digital Input Card Slot 12',
      1: 'FNMUX 16 Port Digital Input Card Slot 28',
      2: 'FNMUX 16 Port Digital Input Card Slot 44',
      3: 'FNMUX 16 Port Digital Input Card Slot 60',
    },
    21: {
      0: 'FNMUX 16 Port Digital Output Card Slot 13',
      1: 'FNMUX 16 Port Digital Output Card Slot 29',
      2: 'FNMUX 16 Port Digital Output Card Slot 45',
      3: 'FNMUX 16 Port Digital Output Card Slot 61',
    },
    22: {
      0: 'FNMUX 16 Port Digital Output Card Slot 14',
      1: 'FNMUX 16 Port Digital Output Card Slot 30',
      2: 'FNMUX 16 Port Digital Output Card Slot 46',
      3: 'FNMUX 16 Port Digital Output Card Slot 62',
    },
    23: {
      0: 'FNMUX 16 Port Digital Readback Card Slot 15',
      1: 'FNMUX 16 Port Digital Readback Card Slot 31',
      2: 'FNMUX 16 Port Digital Readback Card Slot 47',
      3: 'FNMUX 16 Port Digital Readback Card Slot 63',
    },
    24: {
      0: 'FNMUX 16 Port Digital Readback Card Slot 16',
      1: 'FNMUX 16 Port Digital Readback Card Slot 32',
      2: 'FNMUX 16 Port Digital Readback Card Slot 48',
      3: 'FNMUX 16 Port Digital Readback Card Slot 64',
    },
  };

  // Modify slotConfig for Tab 5 to show only cpu-slot and empty slots in Main Rack
  // For Tabs 0–3, update labels for specified slots
  const slotConfig = baseSlotConfig.map((slot) => {
    if (activeTab === 4 && slot.nodeId.startsWith('MAIN')) {
      if (slot.type === ' ') {
        return slot; // Keep CPU slots (5, 6) unchanged
      }
      if (slot.slotNumber === 7) {
        return {
          ...slot,
          type: 'powerSupply',
          label: 'PS1',
          powerSupplyId: 'ps1',
          height: 130, // Static height for slot 7
        };
      }
      if (slot.slotNumber === 8) {
        return {
          ...slot,
          type: 'powerSupply',
          label: 'PS2',
          powerSupplyId: 'ps2',
          height: 130, // Static height for slot 8
        };
      }
      // Mark slots 9 and 10 as empty, along with other non-CPU slots
      return {
        ...slot,
        type: 'empty',
        label: `Empty Slot`,
        startNumber: 1,
      };
    }
    if (slotLabels[slot.slotNumber] && slotLabels[slot.slotNumber][activeTab]) {
      return {
        ...slot,
        label: slotLabels[slot.slotNumber][activeTab],
      };
    }
    return slot;
  });

  const rackConfig = {
    topRack: {
      leftCol: slotConfig
        .filter(
          (slot) => slot.nodeId.startsWith('SUB') && slot.slotNumber % 2 === 1,
        )
        .map((slot) => ({ ...slot })),
      rightCol: slotConfig
        .filter(
          (slot) => slot.nodeId.startsWith('SUB') && slot.slotNumber % 2 === 0,
        )
        .map((slot) => ({ ...slot })),
    },
    bottomRack: {
      leftCol: slotConfig
        .filter(
          (slot) => slot.nodeId.startsWith('MAIN') && slot.slotNumber % 2 === 1,
        )
        .map((slot) => ({ ...slot })),
      rightCol: slotConfig
        .filter(
          (slot) => slot.nodeId.startsWith('MAIN') && slot.slotNumber % 2 === 0,
        )
        .map((slot) => ({ ...slot })),
    },
  };

  const createSlotGroups = (leftCol, rightCol) => {
    const inputSlots = [...leftCol, ...rightCol].sort(
      (a, b) => a.slotNumber - b.slotNumber,
    );
    const groups = [];
    for (let i = 0; i < inputSlots.length; i += 2) {
      if (inputSlots[i] && inputSlots[i + 1]) {
        groups.push([inputSlots[i], inputSlots[i + 1]]);
      } else if (inputSlots[i]) {
        groups.push([
          inputSlots[i],
          {
            slotNumber: inputSlots[i].slotNumber + 1,
            type: 'empty',
            size: 'medium',
            label: 'Empty Slot',
            nodeId: `EMPTY-${inputSlots[i].slotNumber + 1}`,
            startNumber: 1,
          },
        ]);
      }
    }
    return groups;
  };

  const subRackSlotGroups = createSlotGroups(
    rackConfig.topRack.leftCol,
    rackConfig.topRack.rightCol,
  );
  const mainRackSlotGroups = createSlotGroups(
    rackConfig.bottomRack.leftCol,
    rackConfig.bottomRack.rightCol,
  );

  // Define rack labels based on activeTab
  const getRackLabels = (tabIndex) => {
    switch (tabIndex) {
      case 0:
        return { top: 'SUB RACK 2', bottom: 'SUB RACK 1' };
      case 1:
        return { top: 'SUB RACK 4', bottom: 'SUB RACK 3' };
      case 2:
        return { top: 'SUB RACK 6', bottom: 'SUB RACK 5' };
      case 3:
        return { top: 'SUB RACK 8', bottom: 'SUB RACK 7' };
      case 4:
        return { top: '', bottom: 'MAIN RACK' };
      default:
        return { top: 'SUB RACK', bottom: 'SUB RACK' };
    }
  };

  const { top: topRackLabel, bottom: bottomRackLabel } =
    getRackLabels(activeTab);

  return (
    <svg
      width="1280"
      height={activeTab === 4 ? 540 : 1040}
      viewBox={`0 0 1280 ${activeTab === 4 ? 540 : 1040}`}
      xmlns="http://www.w3.org/2000/svg"
    >
      {activeTab !== 4 && (
        <Rack
          title={
            activeTab === 0
              ? 'Sub Rack 2'
              : activeTab === 1
                ? 'Sub Rack 4'
                : activeTab === 2
                  ? 'Sub Rack 6'
                  : 'Sub Rack 8'
          }
          slotGroups={subRackSlotGroups}
          yOffset={20}
          rackLabel={topRackLabel} // Updated rackLabel
          powerSupplyIds={['PS1', 'PS2', 'PS3']}
          slotStatuses={slotStatuses}
          inputStatuses={inputStatuses}
          outputStatuses={outputStatuses}
          errorStatuses={errorStatuses}
          readbackStatuses={readbackStatuses}
          opticalStatuses={opticalStatuses}
          powerSupplyStatuses={powerSupplyStatuses}
          resetIndicators={resetIndicators}
          activeTab={activeTab}
        />
      )}
      <Rack
        title={
          activeTab === 4
            ? 'Main Rack'
            : activeTab === 0
              ? 'Sub Rack 1'
              : activeTab === 1
                ? 'Sub Rack 3'
                : activeTab === 2
                  ? 'Sub Rack 5'
                  : 'Sub Rack 7'
        }
        slotGroups={mainRackSlotGroups}
        yOffset={activeTab === 4 ? 20 : 520}
        rackLabel={bottomRackLabel} // Updated rackLabel
        powerSupplyIds={['PS1', 'PS2', 'PS3']}
        slotStatuses={slotStatuses}
        inputStatuses={inputStatuses}
        outputStatuses={outputStatuses}
        errorStatuses={errorStatuses}
        readbackStatuses={readbackStatuses}
        opticalStatuses={opticalStatuses}
        powerSupplyStatuses={powerSupplyStatuses}
        resetIndicators={resetIndicators}
        activeTab={activeTab}
      />
    </svg>
  );
};

// ErrorBoundary Component
class ErrorBoundary extends React.Component {
  state = { hasError: false, error: null, errorInfo: null };

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    this.setState({ errorInfo });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-red-50 rounded-lg">
          <h2 className="text-lg font-semibold text-red-600">
            Something went wrong.
          </h2>
          <p className="text-gray-600">
            {this.state.error?.message || 'An unexpected error occurred.'}
          </p>
          {this.state.errorInfo && (
            <details className="mt-2">
              <summary className="text-sm text-gray-500 cursor-pointer">
                Error Details
              </summary>
              <pre className="text-xs text-gray-600">
                {this.state.errorInfo.componentStack}
              </pre>
            </details>
          )}
        </div>
      );
    }
    return this.props.children;
  }
}
// Add power supply status keys
const oidkeys_power_supply_status = [
  'PS1Status',
  'PS2Status',
  'ElectroMechCounter',
];

const decode32BitValue = (value) => {
  const uint32 = value >>> 0;
  const bits = [];
  for (let i = 0; i < 32; i++) {
    bits.push((uint32 >> i) & 1);
  }
  return bits;
};

// Main SlotInformationWindow Component

function SlotInformationWindow({ userName }) {
  const [activeTab, setActiveTab] = useState(4);
  const [tabStates, setTabStates] = useState(
    Array(5)
      .fill()
      .map(() => ({
        nodeId: null,
        nodeData: null,
        slotStatuses: Array(16).fill(0),
        inputStatuses: Array(64).fill(0),
        outputStatuses: Array(64).fill(0),
        errorStatuses: Array(64).fill(0),
        readbackStatuses: Array(64).fill(0),
        opticalStatuses: {
          master: {
            optical1: false,
            optical2: false,
            opt1: false,
            opt2: false,
            BoardReady: false,
            ServerORClient: false,
            MCorSC: false,
            Alarm: false,
            SNTP: false,
            RASTA1: false,
            RASTA2: false,
            RASTA3: false,
            RASTA4: false,
            RASTA5: false,
            RASTA6: false,
            RASTA7: false,
            RASTA8: false,
            RASTA9: false,
            RASTA10: false,
          },
          slave: {
            optical1: false,
            optical2: false,
            opt1: false,
            opt2: false,
            BoardReady: false,
            ServerORClient: false,
            MCorSC: false,
            Alarm: false,
            SNTP: false,
            RASTA1: false,
            RASTA2: false,
            RASTA3: false,
            RASTA4: false,
            RASTA5: false,
            RASTA6: false,
            RASTA7: false,
            RASTA8: false,
            RASTA9: false,
            RASTA10: false,
          },
        },
        powerSupplyStatuses: {
          PS1Status: 0,
          PS2Status: 0,
          ElectroMechCounter: 0,
        },
        lastValidPowerSupplyStatuses: {
          PS1Status: 0,
          PS2Status: 0,
          ElectroMechCounter: 0,
        },
        loading: false,
        error: null,
        refreshMessage: '',

        resetIndicators: false,
        isPinging: false,
      })),
  );
  const [isAutoRefreshEnabled, setIsAutoRefreshEnabled] = useState(true);
  const [countdown, setCountdown] = useState(5);
  const [showRefreshMessage, setShowRefreshMessage] = useState(true);
  const [refreshMessage, setRefreshMessage] = useState('Refreshing in 5');
  const [refreshButtonColor, setRefreshButtonColor] = useState('#008000');

  const updateTabState = (tabIndex, updates) => {
    setTabStates((prev) =>
      prev.map((state, index) =>
        index === tabIndex ? { ...state, ...updates } : state,
      ),
    );
  };

  const logger = {
    info: (msg) => console.log(`[INFO] ${new Date().toISOString()} - ${msg}`),
    error: (msg) =>
      console.error(`[ERROR] ${new Date().toISOString()} - ${msg}`),
  };

  useEffect(() => {
    if (!userName) {
      logger.error('No userName provided for logging slot_info cu');
      return;
    }

    const logSlotInfoCu = async () => {
      try {
        await axios.post(
          `${API_BASE_URL}/api/log-activity`,
          {
            actionType: 'OPEN_SLOT_INFO_CU',
            details: JSON.stringify({
              userName,
              timestamp: new Date().toISOString(),
              message: 'slot_info cu',
            }),
            username: userName,
          },
          {
            withCredentials: true,
          },
        );
        // logger.info('Logged OPEN_SLOT_INFO_CU action: slot_info cu');
      } catch (error) {
        logger.error('Failed to log OPEN_SLOT_INFO_CU: ' + error.message);
        toast.error('Failed to log slot information window opening');
      }
    };

    logSlotInfoCu();
  }, [userName]);

  const isFetchingRefs = useRef(Array(5).fill(false));
  const countdownRefs = useRef(Array(5).fill(null));
  const socket = useRef(null);
  const [isTooltipVisible, setIsTooltipVisible] = useState(false);

  // Memoize powerSupplyStatuses
  const memoizedPowerSupplyStatuses = useMemo(
    () =>
      tabStates[activeTab].resetIndicators
        ? tabStates[activeTab].lastValidPowerSupplyStatuses
        : tabStates[activeTab].powerSupplyStatuses,
    [
      tabStates[activeTab].resetIndicators,
      tabStates[activeTab].powerSupplyStatuses,
      tabStates[activeTab].lastValidPowerSupplyStatuses,
    ],
  );

  // Zoom control constants
  const MIN_ZOOM = 0.5;
  const MAX_ZOOM = 4;
  const ZOOM_STEP = 0.1;

  // Socket.IO initialization
  useEffect(() => {
    socket.current = io(API_BASE_URL, {
      withCredentials: true,
      transports: ['websocket'],
    });

    socket.current.on('connect', () => {
      // logger.info('Socket.IO connected');
    });

    socket.current.on('connect_error', (err) => {
      logger.error(`Socket.IO connection error: ${err.message}`);
      toast.error('Failed to connect to WebSocket server');
    });

    return () => {
      if (socket.current) {
        socket.current.disconnect();
        // logger.info('Socket.IO disconnected');
      }
    };
  }, []);

  // Initialize usePingCheck
  const { checkIps, pingStatus } = usePingCheck(socket.current);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const nodeId = params.get('nodesnum');

    if (!nodeId) {
      for (let i = 0; i < 5; i++) {
        updateTabState(i, { error: 'No node ID specified', loading: false });
      }
      toast.error('No node ID specified');
      logger.error('No node ID specified in URL');
      return;
    }

    // Initialize all tabs with nodeId and loading state
    for (let i = 0; i < 5; i++) {
      isFetchingRefs.current[i] = true;
      updateTabState(i, {
        nodeId,
        loading: true,
      });
      document.title = `Slot Information - Tab ${i + 1}`;
      // logger.info(`Initializing Tab ${i + 1} with nodeId: ${nodeId}`);
    }

    // Fetch data for all tabs at once
    const fetchAllTabsData = async () => {
      try {
        // Fetch node details
        const node = await fetchNodeDetails(nodeId, 0); // Use tabIndex 0 for logging
        if (!node) {
          throw new Error('Node details not found');
        }

        // Update all tabs with node data
        for (let i = 0; i < 5; i++) {
          updateTabState(i, { nodeData: node });
        }

        if (
          !node.primary_ip ||
          !node.secondary_ip ||
          !node.community ||
          !node.device_type
        ) {
          throw new Error(
            'Node missing required fields: primary_ip, secondary_ip, community, or device_type',
          );
        }

        // Fetch slot status
        // logger.info(`Fetching slot status for primary_ip: ${node.primary_ip}`);
        const slotStatusResults = await performSnmpGetStatus(
          node.primary_ip,
          node.community,
          node.device_type,
          oidKeys_slot_status,
          'slot_status',
          0, // Use tabIndex 0 for logging
        );
        if (!slotStatusResults) throw new Error('Failed to fetch slot status');
        const slotStatusesArray = oidKeys_slot_status.map((key) =>
          parseInt(slotStatusResults[key] || 0, 10),
        );

        // Fetch input status
        // logger.info(`Fetching input status`);
        const primaryInputStatusResults = await performSnmpGetStatus(
          node.primary_ip,
          node.community,
          node.device_type,
          oidkeys_input_status,
          'inputStatus',
          0,
        );
        const secondaryInputStatusResults = await performSnmpGetStatus(
          node.secondary_ip,
          node.community,
          node.device_type,
          oidkeys_input_status,
          'inputStatus',
          0,
        );
        if (!primaryInputStatusResults || !secondaryInputStatusResults) {
          throw new Error('Failed to fetch input status');
        }

        // Fetch output status
        // logger.info(`Fetching output status`);
        const primaryOutputStatusResults = await performSnmpGetStatus(
          node.primary_ip,
          node.community,
          node.device_type,
          oidkeys_output_status,
          'outputStatus',
          0,
        );
        const secondaryOutputStatusResults = await performSnmpGetStatus(
          node.secondary_ip,
          node.community,
          node.device_type,
          oidkeys_output_status,
          'outputStatus',
          0,
        );
        if (!primaryOutputStatusResults || !secondaryOutputStatusResults) {
          throw new Error('Failed to fetch output status');
        }

        // Fetch error status
        // logger.info(`Fetching error status`);
        const primaryErrorStatusResults = await performSnmpGetStatus(
          node.primary_ip,
          node.community,
          node.device_type,
          oidkeys_error_status,
          'errorStatus',
          0,
        );
        const secondaryErrorStatusResults = await performSnmpGetStatus(
          node.secondary_ip,
          node.community,
          node.device_type,
          oidkeys_error_status,
          'errorStatus',
          0,
        );
        if (!primaryErrorStatusResults || !secondaryErrorStatusResults) {
          throw new Error('Failed to fetch error status');
        }

        // Fetch readback status
        // logger.info(`Fetching readback status`);
        const primaryReadbackStatusResults = await performSnmpGetStatus(
          node.primary_ip,
          node.community,
          node.device_type,
          oidkeys_readback_status,
          'readbackStatus',
          0,
        );
        const secondaryReadbackStatusResults = await performSnmpGetStatus(
          node.secondary_ip,
          node.community,
          node.device_type,
          oidkeys_readback_status,
          'readbackStatus',
          0,
        );
        if (!primaryReadbackStatusResults || !secondaryReadbackStatusResults) {
          throw new Error('Failed to fetch readback status');
        }

        // Fetch optical status
        // logger.info(`Fetching optical status`);
        const opticalResults = {};
        for (const ip of [node.primary_ip, node.secondary_ip]) {
          const results = await performSnmpGetStatus(
            ip,
            node.community,
            node.device_type,
            oidKeys,
            'optical_conn',
            0,
          );
          if (!results)
            throw new Error(`Failed to fetch optical status for IP ${ip}`);
          opticalResults[ip] = results;
        }

        // Fetch CPU status
        // logger.info(`Fetching CPU status`);
        const cpuStatusResults = {};
        for (const ip of [node.primary_ip, node.secondary_ip]) {
          const results = await performSnmpGetStatus(
            ip,
            node.community,
            node.device_type,
            oidKeys_cpu_status,
            'cpuStatus',
            0,
          );
          if (!results)
            throw new Error(`Failed to fetch CPU status for IP ${ip}`);
          cpuStatusResults[ip] = results;
        }

        // Fetch power supply status
        // logger.info(`Fetching power supply status`);
        const powerSupplyStatusResults = await performSnmpGetStatus(
          node.primary_ip,
          node.community,
          node.device_type,
          oidkeys_power_supply_status,
          'powersupplystatus',
          0,
        );
        if (!powerSupplyStatusResults) {
          throw new Error('Failed to fetch power supply status');
        }

        // Process data for each tab
        const oidIndices = {
          0: [0, 1], // Tab 1: inputStatus1, inputStatus2
          1: [2, 3], // Tab 2: inputStatus3, inputStatus4
          2: [4, 5], // Tab 3: inputStatus5, inputStatus6
          3: [6, 7], // Tab 4: inputStatus7, inputStatus8
          4: [0, 1], // Tab 5: same as Tab 1
        };

        for (let tabIndex = 0; tabIndex < 5; tabIndex++) {
          const [oidIndex1, oidIndex2] = oidIndices[tabIndex];

          // Decode and combine statuses for inputs
          const decodeAndCombineStatuses = (results, oidKeys, indices) => {
            const statuses = Array(64).fill(0);
            const [index1, index2] = indices;
            const oid1 = oidKeys[index1];
            const oid2 = oidKeys[index2];
            const bits1 = decode32BitValue(parseInt(results[oid1] || 0, 10));
            const bits2 = decode32BitValue(parseInt(results[oid2] || 0, 10));
            bits1.forEach((bit, i) => {
              statuses[i] = bit;
            });
            bits2.forEach((bit, i) => {
              statuses[i + 32] = bit;
            });
            return statuses;
          };

          const inputStatusesArray = Array(64).fill(0);
          const primaryInputBits = decodeAndCombineStatuses(
            primaryInputStatusResults,
            oidkeys_input_status,
            [oidIndex1, oidIndex2],
          );
          const secondaryInputBits = decodeAndCombineStatuses(
            secondaryInputStatusResults,
            oidkeys_input_status,
            [oidIndex1, oidIndex2],
          );
          for (let i = 0; i < 64; i++) {
            inputStatusesArray[i] =
              primaryInputBits[i] === 1 && secondaryInputBits[i] === 1 ? 1 : 0;
          }

          const outputStatusesArray = Array(64).fill(0);
          const primaryOutputBits = decodeAndCombineStatuses(
            primaryOutputStatusResults,
            oidkeys_output_status,
            [oidIndex1, oidIndex2],
          );
          const secondaryOutputBits = decodeAndCombineStatuses(
            secondaryOutputStatusResults,
            oidkeys_output_status,
            [oidIndex1, oidIndex2],
          );
          for (let i = 0; i < 64; i++) {
            outputStatusesArray[i] =
              primaryOutputBits[i] === 1 && secondaryOutputBits[i] === 1
                ? 1
                : 0;
          }

          const errorStatusesArray = Array(64).fill(0);
          const primaryErrorBits = decodeAndCombineStatuses(
            primaryErrorStatusResults,
            oidkeys_error_status,
            [oidIndex1, oidIndex2],
          );
          const secondaryErrorBits = decodeAndCombineStatuses(
            secondaryErrorStatusResults,
            oidkeys_error_status,
            [oidIndex1, oidIndex2],
          );
          for (let i = 0; i < 64; i++) {
            errorStatusesArray[i] =
              primaryErrorBits[i] === 1 && secondaryErrorBits[i] === 1 ? 1 : 0;
          }

          const readbackStatusesArray = Array(64).fill(0);
          const primaryReadbackBits = decodeAndCombineStatuses(
            primaryReadbackStatusResults,
            oidkeys_readback_status,
            [oidIndex1, oidIndex2],
          );
          const secondaryReadbackBits = decodeAndCombineStatuses(
            secondaryReadbackStatusResults,
            oidkeys_readback_status,
            [oidIndex1, oidIndex2],
          );
          for (let i = 0; i < 64; i++) {
            readbackStatusesArray[i] =
              primaryReadbackBits[i] === 1 && secondaryReadbackBits[i] === 1
                ? 1
                : 0;
          }

          const opticalStatusesObj = {
            master: {
              optical1:
                parseInt(
                  opticalResults[node.primary_ip].optical_conn1 || 0,
                  10,
                ) === 1,
              optical2:
                parseInt(
                  opticalResults[node.primary_ip].optical_conn2 || 0,
                  10,
                ) === 1,
              opt1:
                parseInt(cpuStatusResults[node.primary_ip].OPT1 || 0, 10) === 1,
              opt2:
                parseInt(cpuStatusResults[node.primary_ip].OPT2 || 0, 10) === 1,
              BoardReady:
                parseInt(
                  cpuStatusResults[node.primary_ip].BoardReady || 0,
                  10,
                ) === 1,
              ServerORClient:
                parseInt(
                  cpuStatusResults[node.primary_ip].ServerORClient || 0,
                  10,
                ) === 1,
              MCorSC:
                parseInt(cpuStatusResults[node.primary_ip].MCorSC || 0, 10) ===
                1,
              Alarm:
                parseInt(cpuStatusResults[node.primary_ip].Alarm || 0, 10) ===
                1,
              SNTP:
                parseInt(cpuStatusResults[node.primary_ip].SNTP || 0, 10) === 1,
              RASTA1:
                parseInt(cpuStatusResults[node.primary_ip].RASTA1 || 0, 10) ===
                1,
              RASTA2:
                parseInt(cpuStatusResults[node.primary_ip].RASTA2 || 0, 10) ===
                1,
              RASTA3:
                parseInt(cpuStatusResults[node.primary_ip].RASTA3 || 0, 10) ===
                1,
              RASTA4:
                parseInt(cpuStatusResults[node.primary_ip].RASTA4 || 0, 10) ===
                1,
              RASTA5:
                parseInt(cpuStatusResults[node.primary_ip].RASTA5 || 0, 10) ===
                1,
              RASTA6:
                parseInt(cpuStatusResults[node.primary_ip].RASTA6 || 0, 10) ===
                1,
              RASTA7:
                parseInt(cpuStatusResults[node.primary_ip].RASTA7 || 0, 10) ===
                1,
              RASTA8:
                parseInt(cpuStatusResults[node.primary_ip].RASTA8 || 0, 10) ===
                1,
              RASTA9:
                parseInt(cpuStatusResults[node.primary_ip].RASTA9 || 0, 10) ===
                1,
              RASTA10:
                parseInt(cpuStatusResults[node.primary_ip].RASTA10 || 0, 10) ===
                1,
            },
            slave: {
              optical1:
                parseInt(
                  opticalResults[node.secondary_ip].optical_conn1 || 0,
                  10,
                ) === 1,
              optical2:
                parseInt(
                  opticalResults[node.secondary_ip].optical_conn2 || 0,
                  10,
                ) === 1,
              opt1:
                parseInt(cpuStatusResults[node.secondary_ip].OPT1 || 0, 10) ===
                1,
              opt2:
                parseInt(cpuStatusResults[node.secondary_ip].OPT2 || 0, 10) ===
                1,
              BoardReady:
                parseInt(
                  cpuStatusResults[node.secondary_ip].BoardReady || 0,
                  10,
                ) === 1,
              ServerORClient:
                parseInt(
                  cpuStatusResults[node.secondary_ip].ServerORClient || 0,
                  10,
                ) === 1,
              MCorSC:
                parseInt(
                  cpuStatusResults[node.secondary_ip].MCorSC || 0,
                  10,
                ) === 1,
              Alarm:
                parseInt(cpuStatusResults[node.secondary_ip].Alarm || 0, 10) ===
                1,
              SNTP:
                parseInt(cpuStatusResults[node.secondary_ip].SNTP || 0, 10) ===
                1,
              RASTA1:
                parseInt(
                  cpuStatusResults[node.secondary_ip].RASTA1 || 0,
                  10,
                ) === 1,
              RASTA2:
                parseInt(
                  cpuStatusResults[node.secondary_ip].RASTA2 || 0,
                  10,
                ) === 1,
              RASTA3:
                parseInt(
                  cpuStatusResults[node.secondary_ip].RASTA3 || 0,
                  10,
                ) === 1,
              RASTA4:
                parseInt(
                  cpuStatusResults[node.secondary_ip].RASTA4 || 0,
                  10,
                ) === 1,
              RASTA5:
                parseInt(
                  cpuStatusResults[node.secondary_ip].RASTA5 || 0,
                  10,
                ) === 1,
              RASTA6:
                parseInt(
                  cpuStatusResults[node.secondary_ip].RASTA6 || 0,
                  10,
                ) === 1,
              RASTA7:
                parseInt(
                  cpuStatusResults[node.secondary_ip].RASTA7 || 0,
                  10,
                ) === 1,
              RASTA8:
                parseInt(
                  cpuStatusResults[node.secondary_ip].RASTA8 || 0,
                  10,
                ) === 1,
              RASTA9:
                parseInt(
                  cpuStatusResults[node.secondary_ip].RASTA9 || 0,
                  10,
                ) === 1,
              RASTA10:
                parseInt(
                  cpuStatusResults[node.secondary_ip].RASTA10 || 0,
                  10,
                ) === 1,
            },
          };

          const powerSupplyStatusesObj = {
            PS1Status: parseInt(powerSupplyStatusResults.PS1Status || 0, 10),
            PS2Status: parseInt(powerSupplyStatusResults.PS2Status || 0, 10),
            ElectroMechCounter: parseInt(
              powerSupplyStatusResults.ElectroMechCounter || 0,
              10,
            ),
          };

          updateTabState(tabIndex, {
            slotStatuses: slotStatusesArray,
            inputStatuses: inputStatusesArray,
            outputStatuses: outputStatusesArray,
            errorStatuses: errorStatusesArray,
            readbackStatuses: readbackStatusesArray,
            opticalStatuses: opticalStatusesObj,
            powerSupplyStatuses: powerSupplyStatusesObj,
            lastValidPowerSupplyStatuses: powerSupplyStatusesObj,
            resetIndicators: false,
            error: null,
            loading: false,
          });
        }

        setRefreshMessage('Initial fetch successful');
        setShowRefreshMessage(true);
        setRefreshButtonColor('#008000');
        setCountdown(5);
        // logger.info('Initial fetch successful for all tabs');
      } catch (err) {
        for (let i = 0; i < 5; i++) {
          updateTabState(i, {
            resetIndicators: false,
            error: err.message || 'Failed to fetch data',
            loading: false,
          });
        }
        setRefreshMessage(
          `Initial fetch failed: ${err.message || 'Unknown error'}`,
        );
        setShowRefreshMessage(true);
        setRefreshButtonColor('#ff0000');
        setCountdown(5);
        logger.error(`Initial fetch failed: ${err.message}`);
        toast.error(`Initial fetch failed: ${err.message || 'Unknown error'}`);
      } finally {
        isFetchingRefs.current = isFetchingRefs.current.map(() => false);
      }
    };

    fetchAllTabsData();
  }, []);

  // Fetch data on tab switch if nodeData is missing

  // Auto-refresh logic
  // Auto-refresh logic
  useEffect(() => {
    let interval = null;
    if (isAutoRefreshEnabled) {
      // logger.info('Setting up window-level auto-refresh interval');
      interval = setInterval(async () => {
        // logger.info('Attempting window-level auto-refresh for all tabs');

        const anyFetchingOrPinging = tabStates.some(
          (tabState, index) =>
            isFetchingRefs.current[index] || tabState.isPinging,
        );
        if (anyFetchingOrPinging) {
          // logger.info(
          //   'Skipping auto-refresh due to ongoing fetch or ping in one or more tabs',
          // );
          setRefreshMessage(
            anyFetchingOrPinging
              ? 'Ping check in progress'
              : 'Refresh already in progress',
          );
          setShowRefreshMessage(true);
          setCountdown(5);
          return;
        }

        setTabStates((prev) =>
          prev.map((state) => ({
            ...state,
            isPinging: true,
          })),
        );
        setRefreshMessage('Auto-refreshing...');
        setShowRefreshMessage(true);
        setRefreshButtonColor('#008000');
        setCountdown(5);

        try {
          const firstTabState = tabStates[0];
          if (!firstTabState.nodeData) {
            throw new Error('Node data not available for auto-refresh');
          }
          const areIpsReachable = await checkIps(
            firstTabState.nodeData.primary_ip,
            firstTabState.nodeData.secondary_ip,
          );
          if (!areIpsReachable) {
            const unreachableIps = [];
            if (!pingStatus.primary.isReachable)
              unreachableIps.push(
                `Primary IP (${firstTabState.nodeData.primary_ip})`,
              );
            if (
              !pingStatus.secondary.isReachable &&
              firstTabState.nodeData.secondary_ip !== '0.0.0.0'
            ) {
              unreachableIps.push(
                `Secondary IP (${firstTabState.nodeData.secondary_ip})`,
              );
            }
            logger.error(
              `Window auto-refresh failed: Device Unreachable at ${unreachableIps.join(' and ')}`,
            );
            setRefreshMessage(
              `Auto-refresh failed: Device Unreachable at ${unreachableIps.join(' and ')}`,
            );
            setShowRefreshMessage(true);
            setRefreshButtonColor('#ff0000');
            setCountdown(5);
            toast.error(
              `Window auto-refresh failed: Device Unreachable at ${unreachableIps.join(' and ')}`,
            );
            setTabStates((prev) =>
              prev.map((state) => ({
                ...state,
                isPinging: false,
              })),
            );
            return;
          }

          // Fetch data for all tabs without setting loading state
          await fetchData(0, firstTabState.nodeId, false, true); // Call fetchData with isAutoRefresh=true

          setRefreshMessage('Auto-refresh successful');
          setShowRefreshMessage(true);
          setRefreshButtonColor('#008000');
          setCountdown(5);
          // logger.info('Window auto-refresh successful for all tabs');
        } catch (err) {
          setRefreshMessage(
            `Auto-refresh failed: ${err.message || 'Unknown error'}`,
          );
          setShowRefreshMessage(true);
          setRefreshButtonColor('#ff0000');
          setCountdown(5);
          logger.error(
            `Window auto-refresh failed: ${err.message || 'Unknown error'}`,
          );
          toast.error(
            `Window auto-refresh failed: ${err.message || 'Unknown error'}`,
          );
        } finally {
          setTabStates((prev) =>
            prev.map((state) => ({
              ...state,
              isPinging: false,
            })),
          );
          isFetchingRefs.current = isFetchingRefs.current.map(() => false);
        }
      }, 5000);
    }

    return () => {
      if (interval) {
        clearInterval(interval);
        // logger.info('Cleared window-level auto-refresh interval');
      }
    };
  }, [isAutoRefreshEnabled, tabStates, checkIps, pingStatus]);
  // Countdown logic for auto-refresh
  useEffect(() => {
    let countdownInterval = null;
    if (isAutoRefreshEnabled && showRefreshMessage && countdown !== null) {
      countdownInterval = setInterval(() => {
        setCountdown((prevCountdown) => {
          const newCountdown = prevCountdown - 1;
          if (newCountdown <= 0) {
            // When countdown reaches 0, trigger refresh for all tabs
            if (
              !tabStates.some(
                (state, i) => isFetchingRefs.current[i] || state.isPinging,
              )
            ) {
              setRefreshMessage('Auto-refreshing...');
              setShowRefreshMessage(true);
              setRefreshButtonColor('#008000');
              // Trigger refresh for all tabs
              tabStates.forEach((tabState, index) => {
                if (tabState.nodeId && tabState.nodeData) {
                  fetchData(index, tabState.nodeId, false, true);
                }
              });
            }
            return 5; // Reset countdown
          }
          setRefreshMessage(`Auto-refreshing in ${newCountdown}`);
          return newCountdown;
        });
      }, 1000);
    }

    // Cleanup countdown interval
    return () => {
      if (countdownInterval) {
        clearInterval(countdownInterval);
        // logger.info('Cleared window-level countdown interval');
      }
    };
  }, [isAutoRefreshEnabled, showRefreshMessage, countdown, tabStates]);

  // Fade-out logic for refresh messages
  useEffect(() => {
    let timer = null;
    if (showRefreshMessage && countdown === null) {
      timer = setTimeout(() => {
        setShowRefreshMessage(false);
      }, 3000);
    }
    return () => timer && clearTimeout(timer);
  }, [showRefreshMessage, countdown]);

  // Update lastValidPowerSupplyStatuses
  useEffect(() => {
    const { powerSupplyStatuses } = tabStates[activeTab];
    if (
      powerSupplyStatuses.PS1Status !== 0 ||
      powerSupplyStatuses.PS2Status !== 0 ||
      powerSupplyStatuses.ElectroMechCounter !== 0
    ) {
      updateTabState(activeTab, {
        lastValidPowerSupplyStatuses: powerSupplyStatuses,
      });
    }
  }, [tabStates[activeTab].powerSupplyStatuses]);

  const ipv4Regex =
    /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

  const oidkeys_input_status = [
    'inputStatus1',
    'inputStatus2',
    'inputStatus3',
    'inputStatus4',
    'inputStatus5',
    'inputStatus6',
    'inputStatus7',
    'inputStatus8',
  ];

  const oidkeys_output_status = [
    'outputStatus1',
    'outputStatus2',
    'outputStatus3',
    'outputStatus4',
    'outputStatus5',
    'outputStatus6',
    'outputStatus7',
    'outputStatus8',
  ];

  const oidkeys_error_status = [
    'errorStatus1',
    'errorStatus2',
    'errorStatus3',
    'errorStatus4',
    'errorStatus5',
    'errorStatus6',
    'errorStatus7',
    'errorStatus8',
  ];

  const oidkeys_readback_status = [
    'readbackStatus1',
    'readbackStatus2',
    'readbackStatus3',
    'readbackStatus4',
    'readbackStatus5',
    'readbackStatus6',
    'readbackStatus7',
    'readbackStatus8',
  ];

  const oidKeys = ['optical_conn1', 'optical_conn2'];

  const oidKeys_slot_status = [
    'slot_status1',
    'slot_status2',
    'slot_status3',
    'slot_status4',
    'slot_status5',
    'slot_status6',
    'slot_status7',
    'slot_status8',
    'slot_status9',
    'slot_status10',
    'slot_status11',
    'slot_status12',
    'slot_status13',
    'slot_status14',
    'slot_status15',
    'slot_status16',
    'slot_status17',
    'slot_status18',
    'slot_status19',
    'slot_status20',
    'slot_status21',
    'slot_status22',
    'slot_status23',
    'slot_status24',
    'slot_status25',
    'slot_status26',
    'slot_status27',
    'slot_status28',
    'slot_status29',
    'slot_status30',
    'slot_status31',
    'slot_status32',
    'slot_status33',
    'slot_status34',
    'slot_status35',
    'slot_status36',
    'slot_status37',
    'slot_status38',
    'slot_status39',
    'slot_status40',
    'slot_status41',
    'slot_status42',
    'slot_status43',
    'slot_status44',
    'slot_status45',
    'slot_status46',
    'slot_status47',
    'slot_status48',
    'slot_status49',
    'slot_status50',
    'slot_status51',
    'slot_status52',
    'slot_status53',
    'slot_status54',
    'slot_status55',
    'slot_status56',
    'slot_status57',
    'slot_status58',
    'slot_status59',
    'slot_status60',
    'slot_status61',
    'slot_status62',
    'slot_status63',
    'slot_status64',
  ];

  const oidKeys_cpu_status = [
    'BoardReady',
    'ServerORClient',
    'MCorSC',
    'Alarm',
    'SNTP',
    'RASTA1',
    'RASTA2',
    'RASTA3',
    'RASTA4',
    'RASTA5',
    'RASTA6',
    'RASTA7',
    'RASTA8',
    'RASTA9',
    'RASTA10',
    'OPT1',
    'OPT2',
  ];

  const oidkeys_power_supply_status = [
    'PS1Status',
    'PS2Status',
    'ElectroMechCounter',
  ];

  // Fetch node details with timeout
  const fetchNodeDetails = async (nodeId, tabIndex) => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      const response = await axios.get(
        `${API_BASE_URL}/api/hierarchical-data/${nodeId}`,
        { withCredentials: true, signal: controller.signal },
      );
      clearTimeout(timeoutId);
      // logger.info(
      //   `Tab ${tabIndex + 1}: Fetched node details for nodeId: ${nodeId}`,
      // );
      return response.data;
    } catch (err) {
      logger.error(
        `Tab ${tabIndex + 1}: Error fetching node details for nodeId ${nodeId}: ${err.message}`,
      );
      toast.error(
        `Tab ${tabIndex + 1}: Failed to fetch node details: ${err.message}`,
      );
      return null;
    }
  };

  // SNMP GET function with timeout
  const performSnmpGetStatus = async (
    ip,
    community,
    deviceType,
    oidKeys,
    category,
    tabIndex,
  ) => {
    if (!ip || !ipv4Regex.test(ip)) {
      logger.error(
        `Tab ${tabIndex + 1}: Invalid or missing IP address for ${category}: ${ip}`,
      );
      toast.error(`Tab ${tabIndex + 1}: Invalid or missing IP address`);
      return null;
    }
    if (!community) {
      logger.error(
        `Tab ${tabIndex + 1}: Missing SNMP community string for ${category}`,
      );
      toast.error(`Tab ${tabIndex + 1}: Missing SNMP community string`);
      return null;
    }
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      const response = await axios.post(
        `${API_BASE_URL}/api/snmp/get-data`,
        {
          ip,
          community,
          oidKeys,
          deviceType,
          category,
        },
        { withCredentials: true, signal: controller.signal },
      );
      clearTimeout(timeoutId);
      if (response.data.error) {
        logger.error(
          `Tab ${tabIndex + 1}: SNMP GET for ${category} failed: ${response.data.error}`,
        );
        toast.error(
          `Tab ${tabIndex + 1}: SNMP GET for ${category} failed: ${response.data.error}`,
        );
        return null;
      }
      if (response.data.failedOids?.length > 0) {
        logger.error(
          `Tab ${tabIndex + 1}: Failed OIDs for ${category} on IP ${ip}: ${response.data.failedOids.join(', ')}`,
        );
        toast.warn(
          `Tab ${tabIndex + 1}: Failed to fetch ${response.data.failedOids.length} OIDs for ${category}. Using fallback values.`,
        );
      }
      // logger.info(
      //   `Tab ${tabIndex + 1}: SNMP GET successful for ${category} on IP ${ip}`,
      // );
      return response.data.results;
    } catch (err) {
      logger.error(
        `Tab ${tabIndex + 1}: Error in SNMP GET for ${category} on IP ${ip}: ${err.message}`,
      );
      toast.error(
        `Tab ${tabIndex + 1}: Error performing SNMP GET for ${category}: ${err.message}`,
      );
      return null;
    }
  };

  // Data fetching logic
  const fetchData = async (
    tabIndex,
    nodeIdParam,
    isManualRefresh = false,
    isAutoRefresh = false,
  ) => {
    // logger.info(
    //   `Starting fetchData for ${isAutoRefresh ? 'all tabs' : `Tab ${tabIndex + 1}`}, nodeId: ${nodeIdParam}, isManual: ${isManualRefresh}, isAuto: ${isAutoRefresh}`,
    // );

    // If auto-refresh, fetch for all tabs; otherwise, fetch for specific tab
    const tabsToUpdate = isAutoRefresh ? [0, 1, 2, 3, 4] : [tabIndex];

    // Set loading state only for manual refresh or initial fetch (not auto-refresh)
    if (!isAutoRefresh) {
      tabsToUpdate.forEach((i) => updateTabState(i, { loading: true }));
      setRefreshMessage('Refreshing in 5');
      setShowRefreshMessage(true);
      setCountdown(5);
      setRefreshButtonColor('#008000');
    }
    // Set resetIndicators for all tabs being updated
    tabsToUpdate.forEach((i) =>
      updateTabState(i, { resetIndicators: isAutoRefresh ? false : true }),
    );

    try {
      const node = await fetchNodeDetails(nodeIdParam, tabIndex);
      if (!node) throw new Error('Node details not found');

      tabsToUpdate.forEach((i) => updateTabState(i, { nodeData: node }));

      if (
        !node.primary_ip ||
        !node.secondary_ip ||
        !node.community ||
        !node.device_type
      ) {
        throw new Error(
          'Node missing required fields: primary_ip, secondary_ip, community, or device_type',
        );
      }

      // logger.info(`Fetching slot status for primary_ip: ${node.primary_ip}`);
      const slotStatusResults = await performSnmpGetStatus(
        node.primary_ip,
        node.community,
        node.device_type,
        oidKeys_slot_status,
        'slot_status',
        tabIndex,
      );
      if (!slotStatusResults) throw new Error('Failed to fetch slot status');
      const slotStatusesArray = oidKeys_slot_status.map((key) =>
        parseInt(slotStatusResults[key] || 0, 10),
      );

      // logger.info(`Fetching input status`);
      const primaryInputStatusResults = await performSnmpGetStatus(
        node.primary_ip,
        node.community,
        node.device_type,
        oidkeys_input_status,
        'inputStatus',
        tabIndex,
      );
      const secondaryInputStatusResults = await performSnmpGetStatus(
        node.secondary_ip,
        node.community,
        node.device_type,
        oidkeys_input_status,
        'inputStatus',
        tabIndex,
      );
      if (!primaryInputStatusResults || !secondaryInputStatusResults) {
        throw new Error('Failed to fetch input status');
      }

      // logger.info(`Fetching output status`);
      const primaryOutputStatusResults = await performSnmpGetStatus(
        node.primary_ip,
        node.community,
        node.device_type,
        oidkeys_output_status,
        'outputStatus',
        tabIndex,
      );
      const secondaryOutputStatusResults = await performSnmpGetStatus(
        node.secondary_ip,
        node.community,
        node.device_type,
        oidkeys_output_status,
        'outputStatus',
        tabIndex,
      );
      if (!primaryOutputStatusResults || !secondaryOutputStatusResults) {
        throw new Error('Failed to fetch output status');
      }

      // logger.info(`Fetching error status`);
      const primaryErrorStatusResults = await performSnmpGetStatus(
        node.primary_ip,
        node.community,
        node.device_type,
        oidkeys_error_status,
        'errorStatus',
        tabIndex,
      );
      const secondaryErrorStatusResults = await performSnmpGetStatus(
        node.secondary_ip,
        node.community,
        node.device_type,
        oidkeys_error_status,
        'errorStatus',
        tabIndex,
      );
      if (!primaryErrorStatusResults || !secondaryErrorStatusResults) {
        throw new Error('Failed to fetch error status');
      }

      // logger.info(`Fetching readback status`);
      const primaryReadbackStatusResults = await performSnmpGetStatus(
        node.primary_ip,
        node.community,
        node.device_type,
        oidkeys_readback_status,
        'readbackStatus',
        tabIndex,
      );
      const secondaryReadbackStatusResults = await performSnmpGetStatus(
        node.secondary_ip,
        node.community,
        node.device_type,
        oidkeys_readback_status,
        'readbackStatus',
        tabIndex,
      );
      if (!primaryReadbackStatusResults || !secondaryReadbackStatusResults) {
        throw new Error('Failed to fetch readback status');
      }

      // logger.info(`Fetching optical status`);
      const opticalResults = {};
      for (const ip of [node.primary_ip, node.secondary_ip]) {
        const results = await performSnmpGetStatus(
          ip,
          node.community,
          node.device_type,
          oidKeys,
          'optical_conn',
          tabIndex,
        );
        if (!results)
          throw new Error(`Failed to fetch optical status for IP ${ip}`);
        opticalResults[ip] = results;
      }

      // logger.info(`Fetching CPU status`);
      const cpuStatusResults = {};
      for (const ip of [node.primary_ip, node.secondary_ip]) {
        const results = await performSnmpGetStatus(
          ip,
          node.community,
          node.device_type,
          oidKeys_cpu_status,
          'cpuStatus',
          tabIndex,
        );
        if (!results)
          throw new Error(`Failed to fetch CPU status for IP ${ip}`);
        cpuStatusResults[ip] = results;
      }

      // logger.info(`Fetching power supply status`);
      const powerSupplyStatusResults = await performSnmpGetStatus(
        node.primary_ip,
        node.community,
        node.device_type,
        oidkeys_power_supply_status,
        'powersupplystatus',
        tabIndex,
      );
      if (!powerSupplyStatusResults) {
        throw new Error('Failed to fetch power supply status');
      }

      const oidIndices = {
        0: [0, 1], // Tab 1: inputStatus1, inputStatus2
        1: [2, 3], // Tab 2: inputStatus3, inputStatus4
        2: [4, 5], // Tab 3: inputStatus5, inputStatus6
        3: [6, 7], // Tab 4: inputStatus7, inputStatus8
        4: [0, 1], // Tab 5: same as Tab 1
      };

      tabsToUpdate.forEach((i) => {
        const [oidIndex1, oidIndex2] = oidIndices[i];

        const decodeAndCombineStatuses = (results, oidKeys, indices) => {
          const statuses = Array(64).fill(0);
          const [index1, index2] = indices;
          const oid1 = oidKeys[index1];
          const oid2 = oidKeys[index2];
          const bits1 = decode32BitValue(parseInt(results[oid1] || 0, 10));
          const bits2 = decode32BitValue(parseInt(results[oid2] || 0, 10));
          bits1.forEach((bit, j) => {
            statuses[j] = bit;
          });
          bits2.forEach((bit, j) => {
            statuses[j + 32] = bit;
          });
          return statuses;
        };

        const inputStatusesArray = Array(64).fill(0);
        const primaryInputBits = decodeAndCombineStatuses(
          primaryInputStatusResults,
          oidkeys_input_status,
          [oidIndex1, oidIndex2],
        );
        const secondaryInputBits = decodeAndCombineStatuses(
          secondaryInputStatusResults,
          oidkeys_input_status,
          [oidIndex1, oidIndex2],
        );
        for (let j = 0; j < 64; j++) {
          inputStatusesArray[j] =
            primaryInputBits[j] === 1 && secondaryInputBits[j] === 1 ? 1 : 0;
        }

        const outputStatusesArray = Array(64).fill(0);
        const primaryOutputBits = decodeAndCombineStatuses(
          primaryOutputStatusResults,
          oidkeys_output_status,
          [oidIndex1, oidIndex2],
        );
        const secondaryOutputBits = decodeAndCombineStatuses(
          secondaryOutputStatusResults,
          oidkeys_output_status,
          [oidIndex1, oidIndex2],
        );
        for (let j = 0; j < 64; j++) {
          outputStatusesArray[j] =
            primaryOutputBits[j] === 1 && secondaryOutputBits[j] === 1 ? 1 : 0;
        }

        const errorStatusesArray = Array(64).fill(0);
        const primaryErrorBits = decodeAndCombineStatuses(
          primaryErrorStatusResults,
          oidkeys_error_status,
          [oidIndex1, oidIndex2],
        );
        const secondaryErrorBits = decodeAndCombineStatuses(
          secondaryErrorStatusResults,
          oidkeys_error_status,
          [oidIndex1, oidIndex2],
        );
        for (let j = 0; j < 64; j++) {
          errorStatusesArray[j] =
            primaryErrorBits[j] === 1 && secondaryErrorBits[j] === 1 ? 1 : 0;
        }

        const readbackStatusesArray = Array(64).fill(0);
        const primaryReadbackBits = decodeAndCombineStatuses(
          primaryReadbackStatusResults,
          oidkeys_readback_status,
          [oidIndex1, oidIndex2],
        );
        const secondaryReadbackBits = decodeAndCombineStatuses(
          secondaryReadbackStatusResults,
          oidkeys_readback_status,
          [oidIndex1, oidIndex2],
        );
        for (let j = 0; j < 64; j++) {
          readbackStatusesArray[j] =
            primaryReadbackBits[j] === 1 && secondaryReadbackBits[j] === 1
              ? 1
              : 0;
        }

        const opticalStatusesObj = {
          master: {
            optical1:
              parseInt(
                opticalResults[node.primary_ip].optical_conn1 || 0,
                10,
              ) === 1,
            optical2:
              parseInt(
                opticalResults[node.primary_ip].optical_conn2 || 0,
                10,
              ) === 1,
            opt1:
              parseInt(cpuStatusResults[node.primary_ip].OPT1 || 0, 10) === 1,
            opt2:
              parseInt(cpuStatusResults[node.primary_ip].OPT2 || 0, 10) === 1,
            BoardReady:
              parseInt(
                cpuStatusResults[node.primary_ip].BoardReady || 0,
                10,
              ) === 1,
            ServerORClient:
              parseInt(
                cpuStatusResults[node.primary_ip].ServerORClient || 0,
                10,
              ) === 1,
            MCorSC:
              parseInt(cpuStatusResults[node.primary_ip].MCorSC || 0, 10) === 1,
            Alarm:
              parseInt(cpuStatusResults[node.primary_ip].Alarm || 0, 10) === 1,
            SNTP:
              parseInt(cpuStatusResults[node.primary_ip].SNTP || 0, 10) === 1,
            RASTA1:
              parseInt(cpuStatusResults[node.primary_ip].RASTA1 || 0, 10) === 1,
            RASTA2:
              parseInt(cpuStatusResults[node.primary_ip].RASTA2 || 0, 10) === 1,
            RASTA3:
              parseInt(cpuStatusResults[node.primary_ip].RASTA3 || 0, 10) === 1,
            RASTA4:
              parseInt(cpuStatusResults[node.primary_ip].RASTA4 || 0, 10) === 1,
            RASTA5:
              parseInt(cpuStatusResults[node.primary_ip].RASTA5 || 0, 10) === 1,
            RASTA6:
              parseInt(cpuStatusResults[node.primary_ip].RASTA6 || 0, 10) === 1,
            RASTA7:
              parseInt(cpuStatusResults[node.primary_ip].RASTA7 || 0, 10) === 1,
            RASTA8:
              parseInt(cpuStatusResults[node.primary_ip].RASTA8 || 0, 10) === 1,
            RASTA9:
              parseInt(cpuStatusResults[node.primary_ip].RASTA9 || 0, 10) === 1,
            RASTA10:
              parseInt(cpuStatusResults[node.primary_ip].RASTA10 || 0, 10) ===
              1,
          },
          slave: {
            optical1:
              parseInt(
                opticalResults[node.secondary_ip].optical_conn1 || 0,
                10,
              ) === 1,
            optical2:
              parseInt(
                opticalResults[node.secondary_ip].optical_conn2 || 0,
                10,
              ) === 1,
            opt1:
              parseInt(cpuStatusResults[node.secondary_ip].OPT1 || 0, 10) === 1,
            opt2:
              parseInt(cpuStatusResults[node.secondary_ip].OPT2 || 0, 10) === 1,
            BoardReady:
              parseInt(
                cpuStatusResults[node.secondary_ip].BoardReady || 0,
                10,
              ) === 1,
            ServerORClient:
              parseInt(
                cpuStatusResults[node.secondary_ip].ServerORClient || 0,
                10,
              ) === 1,
            MCorSC:
              parseInt(cpuStatusResults[node.secondary_ip].MCorSC || 0, 10) ===
              1,
            Alarm:
              parseInt(cpuStatusResults[node.secondary_ip].Alarm || 0, 10) ===
              1,
            SNTP:
              parseInt(cpuStatusResults[node.secondary_ip].SNTP || 0, 10) === 1,
            RASTA1:
              parseInt(cpuStatusResults[node.secondary_ip].RASTA1 || 0, 10) ===
              1,
            RASTA2:
              parseInt(cpuStatusResults[node.secondary_ip].RASTA2 || 0, 10) ===
              1,
            RASTA3:
              parseInt(cpuStatusResults[node.secondary_ip].RASTA3 || 0, 10) ===
              1,
            RASTA4:
              parseInt(cpuStatusResults[node.secondary_ip].RASTA4 || 0, 10) ===
              1,
            RASTA5:
              parseInt(cpuStatusResults[node.secondary_ip].RASTA5 || 0, 10) ===
              1,
            RASTA6:
              parseInt(cpuStatusResults[node.secondary_ip].RASTA6 || 0, 10) ===
              1,
            RASTA7:
              parseInt(cpuStatusResults[node.secondary_ip].RASTA7 || 0, 10) ===
              1,
            RASTA8:
              parseInt(cpuStatusResults[node.secondary_ip].RASTA8 || 0, 10) ===
              1,
            RASTA9:
              parseInt(cpuStatusResults[node.secondary_ip].RASTA9 || 0, 10) ===
              1,
            RASTA10:
              parseInt(cpuStatusResults[node.secondary_ip].RASTA10 || 0, 10) ===
              1,
          },
        };

        const powerSupplyStatusesObj = {
          PS1Status: parseInt(powerSupplyStatusResults.PS1Status || 0, 10),
          PS2Status: parseInt(powerSupplyStatusResults.PS2Status || 0, 10),
          ElectroMechCounter: parseInt(
            powerSupplyStatusResults.ElectroMechCounter ||
              tabStates[i].lastValidPowerSupplyStatuses.ElectroMechCounter ||
              0,
            10,
          ),
        };

        updateTabState(i, {
          slotStatuses: slotStatusesArray,
          inputStatuses: inputStatusesArray,
          outputStatuses: outputStatusesArray,
          errorStatuses: errorStatusesArray,
          readbackStatuses: readbackStatusesArray,
          opticalStatuses: opticalStatusesObj,
          powerSupplyStatuses: powerSupplyStatusesObj,
          resetIndicators: false,
          error: null,
          loading: false,
        });
      });

      setRefreshMessage(
        isAutoRefresh ? 'Auto-refresh successful' : 'Refresh successful',
      );
      setShowRefreshMessage(true);
      setRefreshButtonColor('#008000');
      setCountdown(5);
      // logger.info(
      //   `${isAutoRefresh ? 'Auto-refresh' : 'Manual refresh'} successful for ${isAutoRefresh ? 'all tabs' : `Tab ${tabIndex + 1}`}`,
      // );
    } catch (err) {
      tabsToUpdate.forEach((i) => {
        updateTabState(i, {
          resetIndicators: false,
          error: err.message || 'Failed to fetch data',
          loading: false,
        });
      });
      setRefreshMessage(`Refresh failed: ${err.message || 'Unknown error'}`);
      setShowRefreshMessage(true);
      setRefreshButtonColor('#ff0000');
      setCountdown(5);
      logger.error(
        `Refresh failed for ${isAutoRefresh ? 'all tabs' : `Tab ${tabIndex + 1}`}: ${err.message}`,
      );
      toast.error(
        `${isAutoRefresh ? 'Auto-refresh' : `Tab ${tabIndex + 1} refresh`} failed: ${err.message || 'Unknown error'}`,
      );
    } finally {
      tabsToUpdate.forEach((i) => {
        updateTabState(i, { loading: false, isPinging: false });
        isFetchingRefs.current[i] = false;
      });
    }
  };

  const handleRefresh = async (tabIndex) => {
    const state = tabStates[tabIndex];
    if (isFetchingRefs.current[tabIndex] || state.isPinging) {
      toast.info(
        state.isPinging
          ? `Tab ${tabIndex + 1}: Ping check in progress`
          : `Tab ${tabIndex + 1}: Refresh already in progress`,
      );
      return;
    }
    updateTabState(tabIndex, { isPinging: true });
    isFetchingRefs.current[tabIndex] = true;

    try {
      let nodeData = state.nodeData;
      if (!nodeData) {
        // logger.info(
        //   `Tab ${tabIndex + 1}: nodeData missing, attempting to fetch for nodeId: ${state.nodeId}`,
        // );
        nodeData = await fetchNodeDetails(state.nodeId, tabIndex);
        if (!nodeData) {
          throw new Error('Node data not available after retry');
        }
        updateTabState(tabIndex, { nodeData });
      }

      if (!nodeData.primary_ip || !nodeData.secondary_ip) {
        throw new Error('Primary or secondary IP missing');
      }

      const areIpsReachable = await checkIps(
        nodeData.primary_ip,
        nodeData.secondary_ip,
      );
      if (!areIpsReachable) {
        const unreachableIps = [];
        if (!pingStatus.primary.isReachable)
          unreachableIps.push(`Primary IP (${nodeData.primary_ip})`);
        if (
          !pingStatus.secondary.isReachable &&
          nodeData.secondary_ip !== '0.0.0.0'
        ) {
          unreachableIps.push(`Secondary IP (${nodeData.secondary_ip})`);
        }
        throw new Error(
          `Device Unreachable at ${unreachableIps.join(' and ')}`,
        );
      }

      updateTabState(tabIndex, { error: null });
      await fetchData(tabIndex, state.nodeId, true); // Call fetchData for single tab
    } catch (err) {
      updateTabState(tabIndex, {
        error: err.message || 'Failed to initiate refresh',
        loading: false,
        isPinging: false,
      });
      setRefreshMessage(`Refresh failed: ${err.message || 'Unknown error'}`);
      setShowRefreshMessage(true);
      setRefreshButtonColor('#ff0000');
      setCountdown(5);
      logger.error(
        `Tab ${tabIndex + 1}: Refresh failed for node ${state.nodeId}: ${err.message}`,
      );
      toast.error(
        `Tab ${tabIndex + 1}: ${err.message || 'Failed to initiate refresh'}`,
      );
    } finally {
      isFetchingRefs.current[tabIndex] = false;
    }
  };

  const handleClose = () => {
    if (window.confirm('Do you want to close the window?')) {
      // logger.info(`Closing SlotInformationWindow`);
      window.close();
      window.location.href = '/';
    }
  };

  // Create modified slotStatuses for Tab 1
  const modifiedSlotStatuses = useMemo(() => {
    const activeTabData = tabStates[activeTab];
    const slotStatuses = activeTabData.slotStatuses;
    let startIndex, endIndex;
    if (activeTab === 4) {
      // Tab 5: Only CPU slots (5 and 6) should have their original statuses; others set to 0
      const modifiedStatuses = Array(12).fill(0);
      modifiedStatuses[4] = slotStatuses[4]; // Slot 5
      modifiedStatuses[5] = slotStatuses[5]; // Slot 6
      return modifiedStatuses;
    }
    switch (activeTab) {
      case 0: // Tab 1: slot_status1 to slot_status16
        startIndex = 0;
        endIndex = 16;
        break;
      case 1: // Tab 2: slot_status17 to slot_status32
        startIndex = 16;
        endIndex = 32;
        break;
      case 2: // Tab 3: slot_status33 to slot_status48
        startIndex = 32;
        endIndex = 48;
        break;
      case 3: // Tab 4: slot_status49 to slot_status64
        startIndex = 48;
        endIndex = 64;
        break;
    }

    // Create a new array with only the relevant 16 slot statuses
    return slotStatuses.slice(startIndex, endIndex);
  }, [tabStates, activeTab]);
  if (tabStates[activeTab].loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (tabStates[activeTab].error) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-2xl mx-auto bg-white rounded-lg shadow-md p-6">
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-xl font-semibold text-red-600">
              Error - Tab {activeTab + 1}
            </h1>
            <button
              onClick={handleClose}
              className="p-1 rounded-full hover:bg-gray-200 transition-colors"
              aria-label="Close"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#666666"
                strokeWidth="2"
              >
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
          <p className="text-gray-600">{tabStates[activeTab].error}</p>
          <div className="mt-4 flex space-x-4">
            <button
              style={{
                padding: '8px',
                borderRadius: '9999px',
                backgroundColor: tabStates[activeTab].refreshButtonColor,
                color: 'white',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'background-color 0.3s',
                border: 'none',
                cursor: 'pointer',
              }}
              onClick={() => handleRefresh(activeTab)}
            >
              <RefreshCw size={16} style={{ marginRight: '8px' }} />
              Refresh
            </button>
            <button
              onClick={handleClose}
              className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-[auto] mx-auto bg-white rounded-lg shadow-md p-6">
          <div className="flex mb-4 border-b border-gray-200 ">
            {[
              'Main Rack',
              'Sub Rack 1-64',
              'Sub Rack 65-128',
              'Sub Rack 129-192',
              'Sub Rack 193-256',
            ].map((tabName, index) => (
              <button
                key={tabName} // Use tabName as key to avoid issues with index-based keys
                onClick={() =>
                  setActiveTab(tabName === 'Main Rack' ? 4 : index - 1)
                } // Map 'Main Rack' to index 4, others adjusted
                className={`px-4 py-2  cursor-pointer font-bold text-sm tab-button  ${
                  activeTab === (tabName === 'Main Rack' ? 4 : index - 1)
                    ? 'border-b-5 border-blue-600 text-blue-600 '
                    : 'text-gray-600 hover:text-blue-600'
                }`}
              >
                {tabName}
              </button>
            ))}
          </div>
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-xl font-semibold text-gray-800">
              Slot Information:{' '}
              {tabStates[activeTab].nodeData?.name || 'Not available'}
            </h1>
            <div className="flex items-center space-x-2">
              <div className="flex items-center gap-2">
                <div
                  style={{
                    position: 'relative',
                    display: 'inline-block',
                  }}
                  onMouseEnter={() => setIsTooltipVisible(true)}
                  onMouseLeave={() => setIsTooltipVisible(false)}
                >
                  <button
                    className="p-1.5 rounded-md border border-blue-600 bg-blue-600 hover:bg-blue-700 transition-colors cursor-pointer -ml-15"
                    aria-label="Show Controls Info"
                    title="Show Controls Info"
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="white"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="bg-blue-600 p-0.5 rounded shadow-sm"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <path d="M12 16v-4" />
                      <path d="M12 8h.01" />
                    </svg>
                  </button>
                  <div
                    style={{
                      visibility: isTooltipVisible ? 'visible' : 'hidden',
                      width: '300px',
                      backgroundColor: '#333333',
                      color: '#fff',
                      textAlign: 'center',
                      padding: '5px 10px',
                      borderRadius: '15px',
                      position: 'absolute',
                      zIndex: 1,
                      top: '-10%',
                      left: '150%',
                      transform: 'translateX(-50%)',
                      opacity: isTooltipVisible ? 1 : 0,
                      transition: 'opacity 0.2s, visibility 0.2s',
                    }}
                  >
                    zoomIn - Mouse wheel Up
                    <br />
                    zoomOut - Mouse wheel Down
                    <br />
                    click + drag - move through the node
                  </div>
                </div>
                <div
                  style={{
                    width: '60px',
                    height: '30px',
                    backgroundColor: isAutoRefreshEnabled
                      ? '#22c55e'
                      : '#d1d5db',
                    borderRadius: '15px',
                    position: 'relative',
                    cursor: 'pointer',
                    transition: 'background-color 0.3s',
                    display: 'flex',
                    alignItems: 'center',
                    padding: '2px',
                  }}
                  onClick={() => {
                    const newAutoRefreshState = !isAutoRefreshEnabled;
                    setIsAutoRefreshEnabled(newAutoRefreshState);
                    if (!newAutoRefreshState) {
                      setShowRefreshMessage(false);
                      setRefreshMessage('');
                      setCountdown(null);
                    } else {
                      setRefreshMessage('Auto-refreshing in 5');
                      setShowRefreshMessage(true);
                      setCountdown(5);
                      setRefreshButtonColor('#008000');
                    }
                  }}
                  title={
                    isAutoRefreshEnabled
                      ? 'Disable Auto-Refresh'
                      : 'Enable Auto-Refresh'
                  }
                >
                  <motion.div
                    style={{
                      width: '26px',
                      height: '26px',
                      backgroundColor: 'white',
                      borderRadius: '50%',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                    }}
                    animate={{
                      x: isAutoRefreshEnabled ? 30 : 0,
                    }}
                    transition={{
                      type: 'spring',
                      stiffness: 300,
                      damping: 20,
                    }}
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
                  onClick={() => handleRefresh(activeTab)}
                  className="p-1.5 rounded-md border border-green-600 bg-green-600 hover:bg-green-700 transition-colors cursor-pointer"
                  aria-label="Refresh configuration"
                  title="Refresh configuration"
                  disabled={isAutoRefreshEnabled}
                  style={{
                    opacity: isAutoRefreshEnabled ? 0.5 : 1,
                    cursor: isAutoRefreshEnabled ? 'not-allowed' : 'pointer',
                  }}
                >
                  <RefreshCw
                    size={18}
                    className="text-white bg-green-600 p-0.5 rounded shadow-sm"
                  />
                </button>
                <button
                  onClick={handleClose}
                  className="p-1.5 rounded-md border border-red-600 bg-red-600 hover:bg-red-700 transition-colors cursor-pointer"
                  aria-label="Close window"
                  title="Close window"
                >
                  <X
                    size={18}
                    className="text-white bg-red-600 p-0.5 rounded shadow-sm"
                  />
                </button>
              </div>
            </div>
          </div>
          <div className="mb-4 flex flex-row gap-4">
            <p>
              <span className="font-medium">Node IP (Primary):</span>{' '}
              {tabStates[activeTab].nodeData?.primary_ip || 'Not available'}
            </p>
            {tabStates[activeTab].nodeData?.secondary_ip && (
              <p>
                <span className="font-medium">Node IP (Secondary):</span>{' '}
                {tabStates[activeTab].nodeData?.secondary_ip}
              </p>
            )}
          </div>
          <TransformWrapper
            initialScale={MIN_ZOOM}
            minScale={MIN_ZOOM}
            maxScale={MAX_ZOOM}
            initialPositionX={800}
            wheel={{ step: 0.05 }}
            pinch={{ step: 0.05 }}
            doubleClick={{ disabled: true }}
            panning={{ disabled: false, velocityDisabled: true }}
          >
            {({ zoomIn, zoomOut, resetTransform, state }) => {
              const currentScale = state?.scale ?? MIN_ZOOM;
              const currentPositionX = state?.positionX ?? 0;
              const currentPositionY = state?.positionY ?? 0;

              return (
                <>
                  {(showRefreshMessage || countdown !== null) && (
                    <div
                      style={{
                        margin: '10px 0',
                        padding: '10px',
                        backgroundColor:
                          refreshButtonColor === '#ff0000'
                            ? '#fee2e2'
                            : '#d1fae5',
                        color:
                          refreshButtonColor === '#ff0000'
                            ? '#dc2626'
                            : '#065f46',
                        borderRadius: '4px',
                        textAlign: 'center',
                        opacity: 1,
                        transition: 'opacity 0.5s ease-in-out',
                      }}
                    >
                      {countdown !== null
                        ? `Refreshing in ${countdown}`
                        : refreshMessage}
                    </div>
                  )}

                  <div
                    style={{
                      overflow: 'auto', // Force scroll bars for testing
                      maxWidth: '100%',
                      height: 'calc(90vh - 200px)',
                      border: '1px solid #e5e7eb',
                      borderRadius: '4px',
                      marginTop: '10px',
                      position: 'relative',
                    }}
                  >
                    <TransformComponent
                      wrapperStyle={{
                        width: '100%',
                        height: '100%',
                        overflow: 'auto',
                      }}
                      contentStyle={{
                        width: '100%',
                        height: '1040px',
                      }}
                    >
                      <ServerRack
                        slotStatuses={modifiedSlotStatuses}
                        inputStatuses={tabStates[activeTab].inputStatuses}
                        outputStatuses={tabStates[activeTab].outputStatuses}
                        errorStatuses={tabStates[activeTab].errorStatuses}
                        readbackStatuses={tabStates[activeTab].readbackStatuses}
                        opticalStatuses={tabStates[activeTab].opticalStatuses}
                        powerSupplyStatuses={memoizedPowerSupplyStatuses}
                        resetIndicators={tabStates[activeTab].resetIndicators}
                        nodeId={tabStates[activeTab].nodeId}
                        activeTab={activeTab}
                      />
                    </TransformComponent>
                  </div>
                </>
              );
            }}
          </TransformWrapper>
        </div>
      </div>
    </ErrorBoundary>
  );
}

export default SlotInformationWindow;
