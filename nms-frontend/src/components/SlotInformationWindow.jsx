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
}) => {
  const dimensions = {
    small: { width: 150, height: 110, fontSize: 10, titleY: 25, ledY: 35 },
    medium: { width: 150, height: 110, fontSize: 10, titleY: 25, ledY: 35 },
    large: { width: 150, height: 200, fontSize: 11, titleY: 30, ledY: 40 },
  };

  const { width, height, fontSize, titleY, ledY } = dimensions[size];

  // Initialize ledStates for the 4x2 grid (only used for id="PS2" non-PS1/PS2 LEDs)
  const [ledStates, setLedStates] = useState(
    Array(2)
      .fill()
      .map(() => Array(2).fill(false)),
  );

  // Update ledStates only when reset is triggered, not for PS1/PS2 LEDs
  const handleReset = () => {
    setLedStates(
      Arra(2)
        .fill()
        .map(() => Array(2).fill(false)),
    );
  };

  const ledSize = 12;
  const ledSpacing = 5;

  const getPanelLabel = (id) => {
    switch (id) {
      case 'PS1':
        return 'FNMUX-PWR Card';
      case 'PS2':
        return 'FNMUX-PWR CTRL Card';
      case 'PS3':
        return 'FNMUX-PWR Card';
    }
  };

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
  //         <g transform="translate(19, 24)">
  //           {digits.map((digit, index) => (
  //             <DigitWheel key={index} digit={digit} position={index} />
  //           ))}
  //         </g>
  //         <rect
  //           x="16"
  //           y="16"
  //           width="168"
  //           height="24"
  //           fill="url(#glassGradient)"
  //           rx="3"
  //         />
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
      {id === 'PS1' || id === 'PS3' ? (
        <>
          <text
            x={width / 2 - 30}
            y={ledY + 13}
            fontFamily="Arial"
            fontWeight="bold"
            fontSize={fontSize - 2}
            fill="#000000"
            textAnchor="middle"
          >
            110VDC
          </text>
          <text
            x={width / 2 + 30}
            y={ledY + 13}
            fontFamily="Arial"
            fontWeight="bold"
            fontSize={fontSize - 2}
            fill="#000000"
            textAnchor="middle"
          >
            24VDC
          </text>
          <text
            y={ledY + 30}
            fontFamily="Arial"
            fontWeight="bold"
            fontSize={fontSize - 2}
            fill="#000000"
            textAnchor="middle"
          >
            <tspan x={width / 2 - 40}>+</tspan>
            <tspan x={width / 2 - 15}>-</tspan>
            <tspan x={width / 2 + 15}>-</tspan>
            <tspan x={width / 2 + 40}>+</tspan>
          </text>

          <rect
            x="20"
            y={ledY + 35}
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
          <g transform={`translate(20, ${titleY + 10})`}>
            {/* <ElectroMechCounterDisplay
              targetCount={powerSupplyStatuses?.ElectroMechCounter ?? 0}
            />
            <text
              x="54"
              y="50"
              fontFamily="Arial"
              fontSize="7"
              fontWeight="bold"
              fill="#000000"
              textAnchor="middle"
            >
              COUNTER
            </text> */}
          </g>
          <g transform={`translate(10, ${titleY + 80})`}>
            <image href={logo} x={-10} y={0} width="90" height="70" />
            <text
              x={10}
              y={75}
              fontFamily="Arial"
              fontSize="6"
              fontWeight="bold"
              fill="#000000"
              textAnchor="start"
            >
              LOCK SWITCH
            </text>
            <g transform={`translate(65, 10)`}>
              {ledStates.map((row, rowIndex) => (
                <g
                  key={`row-${rowIndex}`}
                  transform={`translate(0, ${rowIndex * (ledSize + ledSpacing + 20)})`}
                >
                  {row.map((isOn, colIndex) => (
                    <g
                      key={`led-${rowIndex}-${colIndex}`}
                      transform={`translate(0, 0)`}
                    >
                      <text
                        x={ledSize / 2}
                        y={rowIndex === 0 ? -2 : 20}
                        fontFamily="Arial"
                        fontSize="6"
                        fill="#000000"
                        textAnchor="middle"
                        fontWeight="bold"
                      >
                        {rowIndex === 0 ? 'MCF' : 'SCF'}
                      </text>
                      <SVGLED isOn={isOn} size={ledSize} color="red" />
                    </g>
                  ))}
                </g>
              ))}
            </g>
          </g>
          <g transform={`translate(${width - 40}, ${titleY + 110})`}>
            <g>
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
            </g>
            <text
              x="-15"
              y="30"
              fontFamily="Arial"
              fontSize="6"
              fontWeight="bold"
              fill="#000000"
              textAnchor="start"
            >
              RESET SWITCH
            </text>
          </g>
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
}) => {
  const rows = type === 'cpu-slot' ? 2 : 2;
  const cols = type === 'cpu-slot' ? 6 : 17;
  const [ledStates, setLedStates] = useState(() => {
    const initialStates = Array(rows)
      .fill()
      .map(() => Array(cols).fill(false));
    if (slotStatus !== 0 && !resetIndicators) {
      initialStates[1][0] = true; // PWR LED
    }
    return initialStates;
  });
  const [portStatuses, setPortStatuses] = useState({
    ethernet: false,
    optical1: false,
    optical2: false,
  });
  const [indicatorOpacity, setIndicatorOpacity] = useState(1);
  const [lastValidSlotStatus, setLastValidSlotStatus] = useState(slotStatus); // New state for last valid slotStatus

  // Update lastValidSlotStatus when slotStatus changes and is valid
  useEffect(() => {
    if (slotStatus !== 0 && !resetIndicators) {
      setLastValidSlotStatus(slotStatus);
    }
  }, [slotStatus, resetIndicators]);

  useEffect(() => {
    setLedStates((prevLedStates) => {
      const newStates = prevLedStates.map((row) => [...row]);

      if (type === 'input-slot') {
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
        const isValid =
          slotNumber === 5
            ? opticalStatuses?.master?.MCorSCValid
            : opticalStatuses?.slave?.MCorSCValid;
        const isMaster = isValid
          ? ((slotNumber === 5
              ? opticalStatuses?.master?.MCorSC
              : opticalStatuses?.slave?.MCorSC) ?? false)
          : false;

        newStates[0][0] =
          opticalStatuses?.master?.ServerORClient &&
          opticalStatuses?.slave?.ServerORClient; // S/C LED
        newStates[0][1] = isValid && !isMaster; // SC LED: ON only if valid and not Master
        newStates[0][2] =
          slotNumber === 5
            ? (opticalStatuses?.master?.SNTP ?? false)
            : (opticalStatuses?.slave?.SNTP ?? false);
        newStates[0][3] =
          slotNumber === 5
            ? (opticalStatuses?.master?.RASTA1 ?? false)
            : (opticalStatuses?.slave?.RASTA1 ?? false);
        newStates[0][4] =
          slotNumber === 5
            ? (opticalStatuses?.master?.opt2 ?? false)
            : (opticalStatuses?.slave?.opt2 ?? false);
        newStates[0][5] = false;

        newStates[1][0] = slotStatus !== 0; // PWR LED
        newStates[1][1] =
          slotNumber === 5
            ? (opticalStatuses?.master?.BoardReady ?? false)
            : (opticalStatuses?.slave?.BoardReady ?? false);
        newStates[1][2] = isValid && isMaster; // MC LED: ON only if valid and Master
        newStates[1][3] =
          slotNumber === 5
            ? (opticalStatuses?.master?.Alarm ?? false)
            : (opticalStatuses?.slave?.Alarm ?? false);
        newStates[1][4] =
          slotNumber === 5
            ? (opticalStatuses?.master?.RASTA2 ?? false)
            : (opticalStatuses?.slave?.RASTA2 ?? false);
        newStates[1][5] =
          slotNumber === 5
            ? (opticalStatuses?.master?.opt1 ?? false)
            : (opticalStatuses?.slave?.opt1 ?? false);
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
  ]);

  const panelHeight = height;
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
  } else {
    slotFill = '#d1d5db';
    slotType = 'empty';
    slotLabel = `Empty Slot `;
  }

  // console.log(
  //   `InputSlotPanel: slotNumber=${slotNumber}, type=${type}, slotStatus=${slotStatus}, parsedSlotStatus=${parsedSlotStatus}, slotType=${slotType}`,
  // );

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
        {/* <text
          x={width - 8}
          y="16"
          fontFamily="Arial"
          fontSize="10"
          fill="#000000"
          fontWeight="600"
          textAnchor="end"
        >
          Slot {slotNumber}
        </text> */}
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
                      {rowIndex === 0 && colIndex < 5 && (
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
                                  ? 'SPR1'
                                  : 'OPT2'}
                        </text>
                      )}
                      {rowIndex === 1 && colIndex < 5 && (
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
                                  ? 'SPR2'
                                  : 'OPT1'}
                        </text>
                      )}
                      {(rowIndex === 0 && colIndex < 5) ||
                      (rowIndex === 1 && colIndex < 5) ? (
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
            {(nodeId === 'MAIN-3' || nodeId === 'MAIN-9') && (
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
            )}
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
  resetIndicators,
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
          height={63}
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
          resetIndicators={resetIndicators}
        />
      </g>
      <g transform="translate(400, 5)">
        <InputSlotPanel
          size={rightSlot.size}
          label={rightSlot.label}
          nodeId={rightSlot.nodeId}
          width={panelWidth}
          height={63}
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
          resetIndicators={resetIndicators}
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
}) => {
  // Determine if this is the Sub Rack
  const isSubRack = title === 'Sub Rack' || rackLabel === 'SUB RACK';

  // Set total groups based on rack type
  const totalGroups = isSubRack ? 4 : 6; // 4 groups for Sub Rack, 6 for Main Rack

  // Define y-positions based on rack type
  const slotGroupYPositions = isSubRack
    ? [20, 90, 300, 370] // 4 groups, 210px gap between y=90 and y=300
    : [20, 90, 160, 230, 300, 370]; // 6 groups for Main Rack

  // Pad slot groups only if necessary (not needed for Sub Rack after removing empty slots)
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
        {isSubRack ? (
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
            {/* Main Rack: Use PowerSupplyPanel */}
            <PowerSupplyPanel
              x="55"
              y="17"
              size="small"
              id={powerSupplyIds[0]}
              powerSupplyStatuses={powerSupplyStatuses}
            />
            <PowerSupplyPanel
              x="55"
              y="130"
              size="large"
              id={powerSupplyIds[1]}
              powerSupplyStatuses={powerSupplyStatuses}
            />
            <PowerSupplyPanel
              x="55"
              y="335"
              size="medium"
              id={powerSupplyIds[2]}
              powerSupplyStatuses={powerSupplyStatuses}
            />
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
            resetIndicators={resetIndicators}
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
}) => {
  const slotConfig = [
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
      label: 'FNMUX 16 Port Digital Output Card Slot 5',
      nodeId: 'MAIN-5',
      startNumber: 1,
    },
    {
      slotNumber: 10,
      type: 'output-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Output Card Slot 6',
      nodeId: 'MAIN-11',
      startNumber: 17,
    },
    {
      slotNumber: 11,
      type: 'readback-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Readback Card Slot 7',
      nodeId: 'MAIN-6',
      startNumber: 1,
    },
    {
      slotNumber: 12,
      type: 'readback-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Readback Card Slot 8',
      nodeId: 'MAIN-12',
      startNumber: 17,
    },
    {
      slotNumber: 13,
      type: 'input-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Input Card Slot 9',
      nodeId: 'SUB-1',
      startNumber: 33,
    },
    {
      slotNumber: 14,
      type: 'input-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Input Card Slot 10',
      nodeId: 'SUB-7',
      startNumber: 49,
    },
    {
      slotNumber: 15,
      type: 'input-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Input Card Slot 11',
      nodeId: 'SUB-2',
      startNumber: 33,
    },
    {
      slotNumber: 16,
      type: 'input-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Input Card Slot 12',
      nodeId: 'SUB-8',
      startNumber: 49,
    },

    {
      slotNumber: 21,
      type: 'output-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Output Card Slot 13',
      nodeId: 'SUB-5',
      startNumber: 33,
    },
    {
      slotNumber: 22,
      type: 'output-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Output Card Slot 14',
      nodeId: 'SUB-11',
      startNumber: 49,
    },
    {
      slotNumber: 23,
      type: 'readback-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Readback Card Slot 15',
      nodeId: 'SUB-6',
      startNumber: 33,
    },
    {
      slotNumber: 24,
      type: 'readback-slot',
      size: 'medium',
      label: 'FNMUX 16 Port Digital Readback Card Slot 16',
      nodeId: 'SUB-12',
      startNumber: 49,
    },
  ];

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

  return (
    <svg
      width="1280"
      height="1040"
      viewBox="0 0 1280 1040"
      xmlns="http://www.w3.org/2000/svg"
    >
      <Rack
        title="Sub Rack"
        slotGroups={subRackSlotGroups}
        yOffset={20}
        rackLabel="SUB RACK"
        powerSupplyIds={['PS1', 'PS2', 'PS3']}
        slotStatuses={slotStatuses}
        inputStatuses={inputStatuses}
        outputStatuses={outputStatuses}
        errorStatuses={errorStatuses}
        readbackStatuses={readbackStatuses}
        opticalStatuses={opticalStatuses}
        resetIndicators={resetIndicators}
      />
      <Rack
        title="Main Rack"
        slotGroups={mainRackSlotGroups}
        yOffset={520}
        rackLabel="MAIN RACK"
        powerSupplyIds={['PS1', 'PS2', 'PS3']}
        slotStatuses={slotStatuses}
        inputStatuses={inputStatuses}
        outputStatuses={outputStatuses}
        errorStatuses={errorStatuses}
        readbackStatuses={readbackStatuses}
        opticalStatuses={opticalStatuses}
        powerSupplyStatuses={powerSupplyStatuses}
        resetIndicators={resetIndicators}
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

// Main SlotInformationWindow Component
function SlotInformationWindow({ userName }) {
  const [nodeId, setNodeId] = useState(null);
  const [nodeData, setNodeData] = useState(null);
  const [slotStatuses, setSlotStatuses] = useState(Array(16).fill(0));
  const [inputStatuses, setInputStatuses] = useState(Array(64).fill(0));
  const [outputStatuses, setOutputStatuses] = useState(Array(64).fill(0));
  const [errorStatuses, setErrorStatuses] = useState(Array(64).fill(0));
  const [readbackStatuses, setReadbackStatuses] = useState(Array(64).fill(0));
  const [opticalStatuses, setOpticalStatuses] = useState({
    master: { optical1: false, optical2: false },
    slave: { optical1: false, optical2: false },
  });
  const [powerSupplyStatuses, setPowerSupplyStatuses] = useState({
    PS1Status: 0,
    PS2Status: 0,
  });
  const [lastValidPowerSupplyStatuses, setLastValidPowerSupplyStatuses] =
    useState({
      PS1Status: 0,
      PS2Status: 0,
      ElectroMechCounter: 0,
    });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshMessage, setRefreshMessage] = useState('');
  const [isAutoRefreshEnabled, setIsAutoRefreshEnabled] = useState(true);
  const [countdown, setCountdown] = useState(null);
  const countdownRef = useRef(null);
  const [showRefreshMessage, setShowRefreshMessage] = useState(false);
  const [refreshButtonColor, setRefreshButtonColor] = useState('#333333');
  const [resetIndicators, setResetIndicators] = useState(false);
  const isFetching = useRef(false);
  const [isPinging, setIsPinging] = useState(false);
  // Initialize Socket.IO client
  const socket = useRef(null);
  const [isTooltipVisible, setIsTooltipVisible] = useState(false);

  // Memoize powerSupplyStatuses to prevent new object references
  const memoizedPowerSupplyStatuses = useMemo(
    () =>
      resetIndicators ? lastValidPowerSupplyStatuses : powerSupplyStatuses,
    [resetIndicators, powerSupplyStatuses, lastValidPowerSupplyStatuses],
  );

  // Zoom control constants
  const MIN_ZOOM = 0.5; // Minimum zoom level (50%)
  const MAX_ZOOM = 4; // Maximum zoom level (200%)
  const ZOOM_STEP = 0.1; // Zoom increment/decrement for buttons

  useEffect(() => {
    // Only log if userName is not empty
    if (!userName) {
      logger.error('No userName provided for logging slot_info fu');
      return;
    }

    const logSlotInfoFu = async () => {
      try {
        await axios.post(
          `${API_BASE_URL}/api/log-activity`,
          {
            actionType: 'OPEN_SLOT_INFO_FU',
            details: JSON.stringify({
              userName,
              timestamp: new Date().toISOString(),
              message: 'slot_info fu',
            }),
            username: userName,
          },
          {
            withCredentials: true,
          },
        );
        // logger.info('Logged OPEN_SLOT_INFO action: slot_info fu');
      } catch (error) {
        logger.error('Failed to log OPEN_SLOT_INFO: ' + error.message);
        toast.error('Failed to log slot information window opening');
      }
    };

    logSlotInfoFu();
  }, [userName]);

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

  // Initialize usePingCheck with socket
  const { checkIps, pingStatus } = usePingCheck(socket.current);

  useEffect(() => {
    let interval;
    let countdownInterval;

    if (isAutoRefreshEnabled && nodeId && nodeData) {
      // Start countdown
      setCountdown(5);
      countdownInterval = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            // Perform ping check before refresh
            if (isFetching.current || isPinging) {
              setShowRefreshMessage(true);
              setRefreshMessage(
                isPinging
                  ? 'Ping check in progress'
                  : 'Refresh already in progress',
              );
              setRefreshButtonColor('#ff0000');
              return 5; // Reset countdown and try again
            }

            // Start ping check
            setIsPinging(true);
            checkIps(nodeData.primary_ip, nodeData.secondary_ip)
              .then((areIpsReachable) => {
                if (!areIpsReachable) {
                  const unreachableIps = [];
                  if (!pingStatus.primary.isReachable)
                    unreachableIps.push(`Primary IP (${nodeData.primary_ip})`);
                  if (
                    !pingStatus.secondary.isReachable &&
                    nodeData.secondary_ip !== '0.0.0.0'
                  ) {
                    unreachableIps.push(
                      `Secondary IP (${nodeData.secondary_ip})`,
                    );
                  }
                  setRefreshMessage(
                    `Auto-refresh failed: Device Unreachable at ${unreachableIps.join(' and ')}`,
                  );
                  setShowRefreshMessage(true);
                  setRefreshButtonColor('#ff0000');
                  toast.error(
                    `Auto-refresh failed: Device Unreachable at ${unreachableIps.join(' and ')}`,
                  );
                  logger.error(
                    `Auto-refresh failed for node ${nodeId}: Device Unreachable at ${unreachableIps.join(' and ')}`,
                  );
                } else {
                  // IPs are reachable, proceed with data fetch
                  setRefreshMessage('Auto-refreshing...');
                  setShowRefreshMessage(true);
                  setRefreshButtonColor('#008000');
                  isFetching.current = true;
                  fetchData(nodeId, false, true)
                    .then(() => {
                      setRefreshMessage('Auto-refresh successful');
                      setShowRefreshMessage(true);
                      setRefreshButtonColor('#008000');
                    })
                    .catch((err) => {
                      setRefreshMessage(
                        `Auto-refresh failed: ${err.message || 'Unknown error'}`,
                      );
                      setShowRefreshMessage(true);
                      setRefreshButtonColor('#ff0000');
                      toast.error(
                        `Auto-refresh failed: ${err.message || 'Unknown error'}`,
                      );
                      logger.error(
                        `Auto-refresh failed for node ${nodeId}: ${err.message}`,
                      );
                    })
                    .finally(() => {
                      isFetching.current = false;
                      setIsPinging(false);
                    });
                }
              })
              .catch((err) => {
                setRefreshMessage(
                  `Auto-refresh ping check failed: ${err.message || 'Unknown error'}`,
                );
                setShowRefreshMessage(true);
                setRefreshButtonColor('#ff0000');
                toast.error(
                  `Auto-refresh ping check failed: ${err.message || 'Unknown error'}`,
                );
                logger.error(
                  `Auto-refresh ping check failed for node ${nodeId}: ${err.message}`,
                );
              })
              .finally(() => {
                setIsPinging(false);
              });

            return 5; // Reset countdown
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      clearInterval(interval);
      clearInterval(countdownInterval);
      setCountdown(null);
      setShowRefreshMessage(false);
      setIsPinging(false);
      isFetching.current = false;
    };
  }, [isAutoRefreshEnabled, nodeId, nodeData, checkIps, pingStatus]);
  // Add fade-out logic
  useEffect(() => {
    if (showRefreshMessage) {
      const timer = setTimeout(() => {
        setShowRefreshMessage(false);
      }, 3000); // 3 seconds to match transition duration
      return () => clearTimeout(timer); // Cleanup to prevent memory leaks
    }
  }, [showRefreshMessage]);
  const ipv4Regex =
    /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

  // Update lastValidPowerSupplyStatuses when powerSupplyStatuses changes
  useEffect(() => {
    if (
      powerSupplyStatuses.PS1Status !== 0 ||
      powerSupplyStatuses.PS2Status !== 0 ||
      powerSupplyStatuses.ElectroMechCounter !== 0
    ) {
      setLastValidPowerSupplyStatuses(powerSupplyStatuses);
    }
  }, [powerSupplyStatuses]);

  const oidkeys_input_status = [
    'inputStatus1',
    'inputStatus2',
    'inputStatus3',
    'inputStatus4',
    'inputStatus5',
    'inputStatus6',
    'inputStatus7',
    'inputStatus8',
    'inputStatus9',
    'inputStatus10',
    'inputStatus11',
    'inputStatus12',
    'inputStatus13',
    'inputStatus14',
    'inputStatus15',
    'inputStatus16',
    'inputStatus17',
    'inputStatus18',
    'inputStatus19',
    'inputStatus20',
    'inputStatus21',
    'inputStatus22',
    'inputStatus23',
    'inputStatus24',
    'inputStatus25',
    'inputStatus26',
    'inputStatus27',
    'inputStatus28',
    'inputStatus29',
    'inputStatus30',
    'inputStatus31',
    'inputStatus32',
    'inputStatus33',
    'inputStatus34',
    'inputStatus35',
    'inputStatus36',
    'inputStatus37',
    'inputStatus38',
    'inputStatus39',
    'inputStatus40',
    'inputStatus41',
    'inputStatus42',
    'inputStatus43',
    'inputStatus44',
    'inputStatus45',
    'inputStatus46',
    'inputStatus47',
    'inputStatus48',
    'inputStatus49',
    'inputStatus50',
    'inputStatus51',
    'inputStatus52',
    'inputStatus53',
    'inputStatus54',
    'inputStatus55',
    'inputStatus56',
    'inputStatus57',
    'inputStatus58',
    'inputStatus59',
    'inputStatus60',
    'inputStatus61',
    'inputStatus62',
    'inputStatus63',
    'inputStatus64',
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
    'outputStatus9',
    'outputStatus10',
    'outputStatus11',
    'outputStatus12',
    'outputStatus13',
    'outputStatus14',
    'outputStatus15',
    'outputStatus16',
    'outputStatus17',
    'outputStatus18',
    'outputStatus19',
    'outputStatus20',
    'outputStatus21',
    'outputStatus22',
    'outputStatus23',
    'outputStatus24',
    'outputStatus25',
    'outputStatus26',
    'outputStatus27',
    'outputStatus28',
    'outputStatus29',
    'outputStatus30',
    'outputStatus31',
    'outputStatus32',
    'outputStatus33',
    'outputStatus34',
    'outputStatus35',
    'outputStatus36',
    'outputStatus37',
    'outputStatus38',
    'outputStatus39',
    'outputStatus40',
    'outputStatus41',
    'outputStatus42',
    'outputStatus43',
    'outputStatus44',
    'outputStatus45',
    'outputStatus46',
    'outputStatus47',
    'outputStatus48',
    'outputStatus49',
    'outputStatus50',
    'outputStatus51',
    'outputStatus52',
    'outputStatus53',
    'outputStatus54',
    'outputStatus55',
    'outputStatus56',
    'outputStatus57',
    'outputStatus58',
    'outputStatus59',
    'outputStatus60',
    'outputStatus61',
    'outputStatus62',
    'outputStatus63',
    'outputStatus64',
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
    'errorStatus9',
    'errorStatus10',
    'errorStatus11',
    'errorStatus12',
    'errorStatus13',
    'errorStatus14',
    'errorStatus15',
    'errorStatus16',
    'errorStatus17',
    'errorStatus18',
    'errorStatus19',
    'errorStatus20',
    'errorStatus21',
    'errorStatus22',
    'errorStatus23',
    'errorStatus24',
    'errorStatus25',
    'errorStatus26',
    'errorStatus27',
    'errorStatus28',
    'errorStatus29',
    'errorStatus30',
    'errorStatus31',
    'errorStatus32',
    'errorStatus33',
    'errorStatus34',
    'errorStatus35',
    'errorStatus36',
    'errorStatus37',
    'errorStatus38',
    'errorStatus39',
    'errorStatus40',
    'errorStatus41',
    'errorStatus42',
    'errorStatus43',
    'errorStatus44',
    'errorStatus45',
    'errorStatus46',
    'errorStatus47',
    'errorStatus48',
    'errorStatus49',
    'errorStatus50',
    'errorStatus51',
    'errorStatus52',
    'errorStatus53',
    'errorStatus54',
    'errorStatus55',
    'errorStatus56',
    'errorStatus57',
    'errorStatus58',
    'errorStatus59',
    'errorStatus60',
    'errorStatus61',
    'errorStatus62',
    'errorStatus63',
    'errorStatus64',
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
    'readbackStatus9',
    'readbackStatus10',
    'readbackStatus11',
    'readbackStatus12',
    'readbackStatus13',
    'readbackStatus14',
    'readbackStatus15',
    'readbackStatus16',
    'readbackStatus17',
    'readbackStatus18',
    'readbackStatus19',
    'readbackStatus20',
    'readbackStatus21',
    'readbackStatus22',
    'readbackStatus23',
    'readbackStatus24',
    'readbackStatus25',
    'readbackStatus26',
    'readbackStatus27',
    'readbackStatus28',
    'readbackStatus29',
    'readbackStatus30',
    'readbackStatus31',
    'readbackStatus32',
    'readbackStatus33',
    'readbackStatus34',
    'readbackStatus35',
    'readbackStatus36',
    'readbackStatus37',
    'readbackStatus38',
    'readbackStatus39',
    'readbackStatus40',
    'readbackStatus41',
    'readbackStatus42',
    'readbackStatus43',
    'readbackStatus44',
    'readbackStatus45',
    'readbackStatus46',
    'readbackStatus47',
    'readbackStatus48',
    'readbackStatus49',
    'readbackStatus50',
    'readbackStatus51',
    'readbackStatus52',
    'readbackStatus53',
    'readbackStatus54',
    'readbackStatus55',
    'readbackStatus56',
    'readbackStatus57',
    'readbackStatus58',
    'readbackStatus59',
    'readbackStatus60',
    'readbackStatus61',
    'readbackStatus62',
    'readbackStatus63',
    'readbackStatus64',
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
  ];

  const oidKeys_cpu_status = [
    'BoardReady',
    'ServerORClient',
    'MCorSC',
    'Alarm',
    'SNTP',
    'RASTA1',
    'RASTA2',
    'OPT1',
    'OPT2',
  ];

  // Logger (mimics C# Logger)
  const logger = {
    info: (msg) => console.log(`[INFO] ${new Date().toISOString()} - ${msg}`),
    error: (msg) =>
      console.error(`[ERROR] ${new Date().toISOString()} - ${msg}`),
  };

  // Fetch node details
  const fetchNodeDetails = async (nodeId) => {
    try {
      const response = await axios.get(
        `${API_BASE_URL}/api/hierarchical-data/${nodeId}`,
        {
          withCredentials: true,
        },
      );
      // logger.info(`Fetched node details for nodeId: ${nodeId}`);
      return response.data;
    } catch (err) {
      console.error(
        `Error fetching node details for nodeId ${nodeId}: ${err.message}`,
      );
      // toast.error('Failed to fetch node details');
      return null;
    }
  };

  // SNMP GET function
  const performSnmpGetStatus = async (
    ip,
    community,
    deviceType,
    oidKeys,
    category,
  ) => {
    if (!ip || !ipv4Regex.test(ip)) {
      logger.error(`Invalid or missing IP address for ${category}: ${ip}`);
      // toast.error('Invalid or missing IP address.');
      return null;
    }
    if (!community) {
      logger.error(`Missing SNMP community string for ${category}`);
      // toast.error('Missing SNMP community string.');
      return null;
    }
    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/snmp/get-data`,
        {
          ip,
          community,
          oidKeys,
          deviceType,
          category,
        },
        { withCredentials: true },
      );
      if (response.data.error) {
        logger.error(`SNMP GET for ${category} failed: ${response.data.error}`);
        // toast.error(`SNMP GET for ${category} failed: ${response.data.error}`);
        return null;
      }
      if (response.data.failedOids?.length > 0) {
        logger.error(
          `Failed OIDs for ${category} on IP ${ip}: ${response.data.failedOids.join(', ')}`,
        );
        // toast.warn(
        //   `Failed to fetch ${response.data.failedOids.length} OIDs for ${category}. Using fallback values.`,
        // );
      }
      //logger.info(`SNMP GET successful for ${category} on IP ${ip}`);
      return response.data.results;
    } catch (err) {
      logger.error(
        `Error in SNMP GET for ${category} on IP ${ip}: ${err.message}`,
      );
      // toast.error(`Error performing SNMP GET for ${category}: ${err.message}`);
      return null;
    }
  };
  // Data fetching logic (mimics Refresh_Click)
  const fetchData = async (
    nodeIdParam,
    isManualRefresh = false,
    isAutoRefresh = false,
  ) => {
    if (!isAutoRefresh) {
      setLoading(true);
    }
    setRefreshButtonColor('#008000');
    if (isManualRefresh) {
      setRefreshMessage('');
      setShowRefreshMessage(false);
    }
    setResetIndicators(true);

    try {
      const node = await fetchNodeDetails(nodeIdParam);
      if (!node) throw new Error('Node details not found');
      setNodeData(node);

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

      const slotStatusResults = await performSnmpGetStatus(
        node.primary_ip,
        node.community,
        node.device_type,
        oidKeys_slot_status,
        'slot_status',
      );
      if (!slotStatusResults) throw new Error('Failed to fetch slot status');
      const slotStatusesArray = oidKeys_slot_status.map((key) =>
        parseInt(slotStatusResults[key] || 0, 10),
      );
      setSlotStatuses(slotStatusesArray);

      const primaryInputStatusResults = await performSnmpGetStatus(
        node.primary_ip,
        node.community,
        node.device_type,
        oidkeys_input_status,
        'inputStatus',
      );
      const secondaryInputStatusResults = await performSnmpGetStatus(
        node.secondary_ip,
        node.community,
        node.device_type,
        oidkeys_input_status,
        'inputStatus',
      );
      if (!primaryInputStatusResults || !secondaryInputStatusResults) {
        throw new Error('Failed to fetch input status');
      }
      const inputStatusesArray = oidkeys_input_status.map((key, index) => {
        const primaryValue = parseInt(primaryInputStatusResults[key] || 0, 10);
        const secondaryValue = parseInt(
          secondaryInputStatusResults[key] || 0,
          10,
        );
        return primaryValue === 1 && secondaryValue === 1 ? 1 : 0;
      });
      setInputStatuses(inputStatusesArray);

      const primaryOutputStatusResults = await performSnmpGetStatus(
        node.primary_ip,
        node.community,
        node.device_type,
        oidkeys_output_status,
        'outputStatus',
      );
      const secondaryOutputStatusResults = await performSnmpGetStatus(
        node.secondary_ip,
        node.community,
        node.device_type,
        oidkeys_output_status,
        'outputStatus',
      );
      if (!primaryOutputStatusResults || !secondaryOutputStatusResults) {
        throw new Error('Failed to fetch output status');
      }
      const outputStatusesArray = oidkeys_output_status.map((key, index) =>
        parseInt(primaryOutputStatusResults[key] || 0, 10) === 1 &&
        parseInt(secondaryOutputStatusResults[key] || 0, 10) === 1
          ? 1
          : 0,
      );
      setOutputStatuses(outputStatusesArray);

      const primaryErrorStatusResults = await performSnmpGetStatus(
        node.primary_ip,
        node.community,
        node.device_type,
        oidkeys_error_status,
        'errorStatus',
      );
      const secondaryErrorStatusResults = await performSnmpGetStatus(
        node.secondary_ip,
        node.community,
        node.device_type,
        oidkeys_error_status,
        'errorStatus',
      );
      if (!primaryErrorStatusResults || !secondaryErrorStatusResults) {
        throw new Error('Failed to fetch error status');
      }
      const errorStatusesArray = oidkeys_error_status.map((key, index) =>
        parseInt(primaryErrorStatusResults[key] || 0, 10) === 1 &&
        parseInt(secondaryErrorStatusResults[key] || 0, 10) === 1
          ? 1
          : 0,
      );
      setErrorStatuses(errorStatusesArray);

      const primaryReadbackStatusResults = await performSnmpGetStatus(
        node.primary_ip,
        node.community,
        node.device_type,
        oidkeys_readback_status,
        'readbackStatus',
      );
      const secondaryReadbackStatusResults = await performSnmpGetStatus(
        node.secondary_ip,
        node.community,
        node.device_type,
        oidkeys_readback_status,
        'readbackStatus',
      );
      if (!primaryReadbackStatusResults || !secondaryReadbackStatusResults) {
        throw new Error('Failed to fetch readback status');
      }
      const readbackStatusesArray = oidkeys_readback_status.map((key, index) =>
        parseInt(primaryReadbackStatusResults[key] || 0, 10) === 1 &&
        parseInt(secondaryReadbackStatusResults[key] || 0, 10) === 1
          ? 1
          : 0,
      );
      setReadbackStatuses(readbackStatusesArray);

      const opticalResults = {};
      for (const ip of [node.primary_ip, node.secondary_ip]) {
        const results = await performSnmpGetStatus(
          ip,
          node.community,
          node.device_type,
          oidKeys,
          'optical_conn',
        );
        if (!results)
          throw new Error(`Failed to fetch optical status for IP ${ip}`);
        opticalResults[ip] = results;
      }

      const cpuStatusResults = {};
      for (const ip of [node.primary_ip, node.secondary_ip]) {
        const results = await performSnmpGetStatus(
          ip,
          node.community,
          node.device_type,
          oidKeys_cpu_status,
          'cpuStatus',
        );
        if (!results)
          throw new Error(`Failed to fetch CPU status for IP ${ip}`);
        cpuStatusResults[ip] = results;
      }

      const opticalStatusesObj = {
        master: {
          optical1:
            parseInt(opticalResults[node.primary_ip].optical_conn1 || 0, 10) ===
            1,
          optical2:
            parseInt(opticalResults[node.primary_ip].optical_conn2 || 0, 10) ===
            1,
          opt1: parseInt(cpuStatusResults[node.primary_ip].OPT1 || 0, 10) === 1,
          opt2: parseInt(cpuStatusResults[node.primary_ip].OPT2 || 0, 10) === 1,
          BoardReady:
            parseInt(cpuStatusResults[node.primary_ip].BoardReady || 0, 10) ===
            1,
          ServerORClient:
            parseInt(
              cpuStatusResults[node.primary_ip].ServerORClient || 0,
              10,
            ) === 1,
          MCorSC:
            parseInt(cpuStatusResults[node.primary_ip].MCorSC || 0, 10) === 1
              ? true
              : parseInt(cpuStatusResults[node.primary_ip].MCorSC || 0, 10) ===
                  0
                ? false
                : false,
          MCorSCValid:
            parseInt(cpuStatusResults[node.primary_ip].MCorSC || 0, 10) === 1 ||
            parseInt(cpuStatusResults[node.primary_ip].MCorSC || 0, 10) === 0,
          Alarm:
            parseInt(cpuStatusResults[node.primary_ip].Alarm || 0, 10) === 1,
          SNTP: parseInt(cpuStatusResults[node.primary_ip].SNTP || 0, 10) === 1,
          RASTA1:
            parseInt(cpuStatusResults[node.primary_ip].RASTA1 || 0, 10) === 1,
          RASTA2:
            parseInt(cpuStatusResults[node.primary_ip].RASTA2 || 0, 10) === 1,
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
            parseInt(cpuStatusResults[node.secondary_ip].MCorSC || 0, 10) === 1
              ? true
              : parseInt(
                    cpuStatusResults[node.secondary_ip].MCorSC || 0,
                    10,
                  ) === 0
                ? false
                : false,
          MCorSCValid:
            parseInt(cpuStatusResults[node.secondary_ip].MCorSC || 0, 10) ===
              1 ||
            parseInt(cpuStatusResults[node.secondary_ip].MCorSC || 0, 10) === 0,
          Alarm:
            parseInt(cpuStatusResults[node.secondary_ip].Alarm || 0, 10) === 1,
          SNTP:
            parseInt(cpuStatusResults[node.secondary_ip].SNTP || 0, 10) === 1,
          RASTA1:
            parseInt(cpuStatusResults[node.secondary_ip].RASTA1 || 0, 10) === 1,
          RASTA2:
            parseInt(cpuStatusResults[node.secondary_ip].RASTA2 || 0, 10) === 1,
        },
      };
      setOpticalStatuses(opticalStatusesObj);

      const powerSupplyStatusResults = await performSnmpGetStatus(
        node.primary_ip,
        node.community,
        node.device_type,
        oidkeys_power_supply_status,
        'powersupplystatus',
      );
      if (!powerSupplyStatusResults) {
        throw new Error('Failed to fetch power supply status');
      }
      const powerSupplyStatusesObj = {
        PS1Status: parseInt(powerSupplyStatusResults.PS1Status || 0, 10),
        PS2Status: parseInt(powerSupplyStatusResults.PS2Status || 0, 10),
        ElectroMechCounter: parseInt(
          powerSupplyStatusResults.ElectroMechCounter ||
            lastValidPowerSupplyStatuses.ElectroMechCounter ||
            0,
          10,
        ), // Fallback to last valid value
      };
      setPowerSupplyStatuses(powerSupplyStatusesObj);

      setResetIndicators(false);
      if (isManualRefresh) {
        setRefreshMessage('Refresh successful');
        setShowRefreshMessage(true);
        setRefreshButtonColor('#008000');
      }
    } catch (err) {
      setResetIndicators(false);
      setError(err.message || 'Failed to fetch data');
      if (isManualRefresh) {
        setRefreshMessage(`Refresh failed: ${err.message || 'Unknown error'}`);
        setShowRefreshMessage(true);
        setRefreshButtonColor('#ff0000');
      }
      logger.error(`Refresh failed for node ${nodeIdParam}: ${err.message}`);
    } finally {
      setLoading(false);
      isFetching.current = false;
    }
  };
  useEffect(() => {
    if (isFetching.current) return;
    isFetching.current = true;

    const params = new URLSearchParams(window.location.search);
    const nodeIdParam = params.get('nodesnum');

    if (!nodeIdParam) {
      setError('No node ID specified');
      setLoading(false);
      isFetching.current = false;
      toast.error('No node ID specified');
      // logger.error('No node ID specified in URL');
      return;
    }

    setNodeId(nodeIdParam);
    document.title = `Slot Information`;
    // logger.info(
    //   `Initializing SlotInformationWindow for nodeId: ${nodeIdParam}`,
    // );

    fetchData(nodeIdParam, false); // Pass false for initial load
  }, []);

  const handleRefresh = async () => {
    if (isFetching.current || isPinging) {
      toast.info(
        isPinging ? 'Ping check in progress' : 'Refresh already in progress',
      );
      return;
    }
    setIsPinging(true);
    isFetching.current = true;

    try {
      if (!nodeData) {
        throw new Error('Node data not available');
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
        throw new Error(`Device Unreachable !! Check connectivity..`);
      }

      setError(null);
      fetchData(nodeId, true);
      // toast.info('Data refresh requested.');
      // logger.info(`Refresh requested for node: ${nodeId}`);
    } catch (err) {
      setError(err.message || 'Failed to initiate refresh');
      setRefreshMessage(`Refresh failed: ${err.message || 'Unknown error'}`);
      setShowRefreshMessage(true);
      setRefreshButtonColor('#ff0000');
      toast.error(err.message || 'Failed to initiate refresh');
      logger.error(`Refresh failed for node ${nodeId}: ${err.message}`);
    } finally {
      setIsPinging(false);
      isFetching.current = false;
    }
  };

  const handleClose = () => {
    if (window.confirm('Do you want to close the window?')) {
      // logger.info(`Closing SlotInformationWindow for node: ${nodeId}`);
      window.close();
      // Fallback redirect if window.close() doesn't work
      window.location.href = '/';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-2xl mx-auto bg-white rounded-lg shadow-md p-6">
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-xl font-semibold text-red-600">Error</h1>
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
          <p className="text-gray-600">{error}</p>
          <div className="mt-4 flex space-x-4">
            <button
              style={{
                padding: '8px',
                borderRadius: '9999px',
                backgroundColor: refreshButtonColor,
                color: 'white',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'background-color 0.3s',
                border: 'none',
                cursor: 'pointer',
              }}
              onClick={handleRefresh}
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
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-xl font-semibold text-gray-800">
              Slot Information: {nodeData?.name || 'Not available'}
            </h1>
            <div className="flex items-center space-x-2">
              <div className="flex items-center gap-2">
                {/* Tooltip Button */}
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

                {/* Sliding Toggle Button */}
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
                  onClick={() => setIsAutoRefreshEnabled((prev) => !prev)}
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

                {/* Refresh Button */}
                <button
                  onClick={handleRefresh}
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

                {/* Close Button */}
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
              {nodeData?.primary_ip || 'Not available'}
            </p>
            {nodeData?.secondary_ip && (
              <p>
                <span className="font-medium">Node IP (Secondary):</span>{' '}
                {nodeData?.secondary_ip}
              </p>
            )}
          </div>
          <TransformWrapper
            initialScale={MIN_ZOOM}
            minScale={MIN_ZOOM}
            maxScale={MAX_ZOOM}
            wheel={{ step: 0.05 }}
            pinch={{ step: 0.05 }}
            doubleClick={{ disabled: true }}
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
                        opacity:
                          showRefreshMessage || countdown !== null ? 1 : 0,
                        transition: 'opacity 2s ease-in-out',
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
                      height: 'calc(96vh - 200px)',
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
                        slotStatuses={slotStatuses}
                        inputStatuses={inputStatuses}
                        outputStatuses={outputStatuses}
                        errorStatuses={errorStatuses}
                        readbackStatuses={readbackStatuses}
                        opticalStatuses={opticalStatuses}
                        powerSupplyStatuses={memoizedPowerSupplyStatuses}
                        resetIndicators={resetIndicators}
                        nodeId={nodeId}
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
