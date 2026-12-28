import React from 'react';

const SVGLED = ({
  isOn,
  size = 12,
  onClick,
  color = 'green',
  opacity = 1,
  blinking = false,
}) => {
  const fillColor = isOn
    ? color === 'red'
      ? '#ff0000'
      : color === 'yellow'
      ? '#ffd700'
      : '#00ff00'
    : '#333333';

  const glowColor = isOn
    ? color === 'red'
      ? '#ff4444'
      : color === 'yellow'
      ? '#ffff66'
      : '#44ff44'
    : 'none';

  return (
    <svg
      width={size * 2}
      height={size * 2}
      viewBox="0 0 24 24"
      style={{
        filter: isOn ? `drop-shadow(0 0 6px ${glowColor})` : 'none',
        cursor: onClick ? 'pointer' : 'default',
        opacity,
        animation: isOn && blinking ? 'blink 0.8s infinite alternate' : 'none',
      }}
    >
      <circle cx="12" cy="12" r="10" fill={fillColor} stroke="#444" strokeWidth="2" onClick={onClick} />
      {isOn && <circle cx="12" cy="12" r="5" fill="rgba(255, 255, 255, 0.6)" />}
      <style jsx>{`
        @keyframes blink {
          from { opacity: 0.6; }
          to { opacity: 1; }
        }
      `}</style>
    </svg>
  );
};

const LedStatus5022 = () => {
  return (
    <svg viewBox="0 0 1600 340" className="w-full h-auto">
      {/* Background – now matches main panel height */}
      <rect x="0" y="0" width="1600" height="340" fill="#d4d4d4" />

      {/* Black borders – adjusted to match height */}
      <rect x="0" y="0"   width="1600" height="15" fill="#1a1a1a" />
      <rect x="0" y="325" width="1600" height="15" fill="#1a1a1a" />  {/* 340 - 15 = 325 */}
      <rect x="0" y="0"   width="15"   height="340" fill="#1a1a1a" />
      <rect x="1585" y="0" width="15"  height="340" fill="#1a1a1a" />

      {/* Main section boxes – moved up a bit to center better */}
      <rect x="214.5" y="55" width="604.5" height="170" fill="none" stroke="black" strokeWidth="3" />
      <rect x="520"   y="55" width="299"   height="170" fill="none" stroke="black" strokeWidth="3" />

      {/* SPEED label */}
      <text x="370" y="83" fontSize="26" fontWeight="bold" fontFamily="Arial" textAnchor="middle">
        SPEED
      </text>

      {/* SPEED top row - Yellow LEDs */}
      <g transform="translate(250, 103)"><SVGLED isOn={true} size={15} color="yellow" /></g>
      <g transform="translate(320.5, 103)"><SVGLED isOn={true} size={15} color="yellow" /></g>
      <g transform="translate(390, 103)"><SVGLED isOn={true} size={15} color="yellow" /></g>
      <g transform="translate(457.5, 103)"><SVGLED isOn={true} size={15} color="yellow" /></g>

      {/* SPEED bottom row - Green LEDs + labels */}
      <g transform="translate(250, 153)"><SVGLED isOn={true} size={15} color="green" /></g>
      <text x="263" y="195" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">OPT1</text>

      <g transform="translate(320.5, 153)"><SVGLED isOn={true} size={15} color="green" /></g>
      <text x="336.5" y="195" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">OPT2</text>

      <g transform="translate(390, 153)"><SVGLED isOn={true} size={15} color="green" /></g>
      <text x="410" y="195" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">COP1</text>

      <g transform="translate(457.5, 153)"><SVGLED isOn={true} size={15} color="green" /></g>
      <text x="475.5" y="195" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">COP2</text>

      <text x="373" y="217" fontSize="18" fontWeight="bold" fontFamily="Arial" textAnchor="middle">
        LINK STATE
      </text>

      {/* RB1–RB4 labels */}
      <text x="572" y="83" fontSize="21" fontWeight="bold" fontFamily="Arial" textAnchor="middle">RB1</text>
      <text x="637" y="83" fontSize="21" fontWeight="bold" fontFamily="Arial" textAnchor="middle">RB2</text>
      <text x="702" y="83" fontSize="21" fontWeight="bold" fontFamily="Arial" textAnchor="middle">RB3</text>
      <text x="767" y="83" fontSize="21" fontWeight="bold" fontFamily="Arial" textAnchor="middle">RB4</text>

      {/* BLOCK top row - Red LEDs */}
      <g transform="translate(562, 103)"><SVGLED isOn={true} size={15} color="red" /></g>
      <g transform="translate(627, 103)"><SVGLED isOn={true} size={15} color="red" /></g>
      <g transform="translate(692, 103)"><SVGLED isOn={true} size={15} color="red" /></g>
      <g transform="translate(757, 103)"><SVGLED isOn={true} size={15} color="red" /></g>

      {/* BLOCK bottom row - Yellow LEDs + labels */}
      <g transform="translate(562, 153)"><SVGLED isOn={true} size={15} color="yellow" /></g>
      <text x="575" y="195" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">OPT1</text>

      <g transform="translate(627, 153)"><SVGLED isOn={true} size={15} color="yellow" /></g>
      <text x="640" y="195" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">OPT2</text>

      <g transform="translate(692, 153)"><SVGLED isOn={true} size={15} color="yellow" /></g>
      <text x="710" y="195" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">COP1</text>

      <g transform="translate(757, 153)"><SVGLED isOn={true} size={15} color="yellow" /></g>
      <text x="775" y="195" fontSize="17" fontFamily="Arial" textAnchor="middle" fontWeight="bold">COP2</text>

      <text x="669.5" y="217" fontSize="18" fontWeight="bold" fontFamily="Arial" textAnchor="middle">
        BLOCK STATE
      </text>

      {/* PWR */}
      <g transform="translate(123.5, 133)"><SVGLED isOn={true} size={15} color="green" /></g>
      <text x="123.5" y="220" fontSize="21" fontWeight="bold" fontFamily="Arial" textAnchor="middle">PWR</text>

      {/* RST */}
      <circle cx="1177" cy="183" r="23" fill="#3a3a3a" stroke="#1a1a1a" strokeWidth="4" />
      <circle cx="1177" cy="183" r="15" fill="#2a2a2a" />
      <text x="1177" y="235" fontSize="21" fontWeight="bold" fontFamily="Arial" textAnchor="middle" fill="black">
        RST
      </text>
    </svg>
  );
};

export default LedStatus5022;