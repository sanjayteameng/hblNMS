import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import axios from 'axios';
import { API_BASE_URL } from '../../../../config';

const CARD_TYPE_MAP = {
  1: 'ScadaEth',
  2: 'FXO4FXSPanel',
  3: 'EM',
  4: 'EM4Quad',
  9: 'V35',
  10: 'RSTP',
  11: 'FXO',
  12: 'FXS',
  13: 'EMInterface',
  14: 'RS232',
  15: 'NoCard',
};


const e1Options = ['0', '1', '3', '4', '5', '6', '7', '8'];
const timeslotOptions = ['0', '1', '3', '4', '5', '6', '7', '8'];
const inputGainOptions = ['-13dB', '-12dB', '-11dB', '-10dB', '-9dB', '-8dB', '-7dB', '-6dB', '-5dB', '-4dB', '-3dB', '-2dB', '-1dB', '0dB', '1dB', '2dB', '3dB'];
const outputGainOptions = ['-3dB', '-2dB', '-1dB', '0dB', '1dB', '2dB', '3dB', '4dB', '5dB', '6dB', '7dB', '8dB', '9dB', '10dB', '11dB', '12dB', '13dB'];

const inputGainMap = {
  0: '-13dB', 1: '-12dB', 2: '-11dB', 3: '-10dB', 4: '-9dB', 5: '-8dB', 6: '-7dB', 7: '-6dB',
  8: '-5dB', 9: '-4dB', 10: '-3dB', 11: '-2dB', 12: '-1dB', 13: '0dB', 14: '1dB', 15: '2dB', 16: '3dB',
};

const outputGainMap = {
  0: '-3dB', 1: '-2dB', 2: '-1dB', 3: '0dB', 4: '1dB', 5: '2dB', 6: '3dB', 7: '4dB',
  8: '5dB', 9: '6dB', 10: '7dB', 11: '8dB', 12: '9dB', 13: '10dB', 14: '11dB', 15: '12dB', 16: '13dB',
};

const scadaFramingMap = {
  1: 'Unframe',
  2: 'PCM31',
  3: 'PCM30',
};

const scadaClockMap = {
  1: 'Int Clk',
  2: 'Rec from E1',
};

const scadaCrcMap = {
  0: 'Disabled',
  1: 'Enabled',
};

const scadaSpeedOptions = [
  ...Array.from({ length: 31 }, (_, i) => `${(i + 1) * 64}Kbps`),
  '2048Kbps',
];

const runningMediaMap = {
  0: 'N/A', //add this for default value
  1: 'QUAD',
  2: 'E1_Media',
};

const quadStatusMap = {
  0: 'UP', //1
  1: 'DOWN', //2
};

const modemModeMap = {
  1: 'Master',
  2: 'Slave',
};

const runningMediaToRaw = (label) => {
  const normalized = String(label || '').trim();
  if (normalized === 'QUAD') return 1;
  if (normalized === 'Optical') return 2;
  return 1; // default
};

const quadStatusToRaw = (label) => {
  const normalized = String(label || '').trim();
  if (normalized === 'UP') return 1;
  if (normalized === 'DOWN') return 2;
  return 1;
};

const modemModeToRaw = (label) => {
  const normalized = String(label || '').trim();
  if (normalized === 'Master') return 1;
  if (normalized === 'Slave') return 2;
  return 1;
};


const scadaSpeedToLabel = (value) => {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return '';
  if (numericValue === 0) return '2048Kbps';
  if (numericValue >= 1 && numericValue <= 31) return `${numericValue * 64}Kbps`;
  return '';
};

function scadaLabelToRawValue(label, map) {
  const normalizedLabel = String(label || '').trim();
  const entry = Object.entries(map).find(([, mappedLabel]) => mappedLabel === normalizedLabel);
  return entry ? Number(entry[0]) : null;
}

function scadaSpeedLabelToRaw(label) {
  const normalizedLabel = String(label || '').trim();
  if (normalizedLabel === '2048Kbps') return 0;
  const match = normalizedLabel.match(/^(\d+)Kbps$/);
  if (!match) return null;
  const kbps = Number(match[1]);
  if (kbps >= 64 && kbps <= 1984 && kbps % 64 === 0) {
    return kbps / 64;
  }
  return null;
}

function normalizeSlotKey(value) {
  return String(value || '').replace(/^slot/i, '');
}

function formatGain(value, gainMap, fallback) {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) && gainMap[numericValue] ? gainMap[numericValue] : fallback;
}

function gainLabelToRawValue(label, gainMap) {
  const normalizedLabel = String(label || '').trim();
  const entry = Object.entries(gainMap).find(([, mappedLabel]) => mappedLabel === normalizedLabel);
  return entry ? Number(entry[0]) : null;
}

function getNodeDetails(data) {
  return {
    ip: data?.ip_address || data?.ip,
    community: data?.community || data?.snmp_community,
    deviceType: data?.device_model || data?.model || data?.deviceType,
  };
}

// ── Palette (teal headers kept consistent across every table) ──────────
const palette = {
  em:    { header: '#039696', accent: '#334155', row: '#f8f9fb', badge: '#e2e8f0', badgeText: '#334155' },
  fxs:   { header: '#039696', accent: '#1f5447', row: '#f5faf8', badge: '#d1ece4', badgeText: '#1f5447' },
  rs232: { header: '#039696', accent: '#3d3270', row: '#f7f5fb', badge: '#e2ddf5', badgeText: '#3d3270' },
  spd:   { header: '#039696', accent: '#2c3e50', row: '#f8f9fb', badge: '#e2e8f0', badgeText: '#2c3e50' },
};

// ── Select ───────────────────────────────────────────────
const Select = ({ options, value, onChange, accent }) => (
  <div style={{ position: 'relative' }}>
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      style={{
        appearance: 'none',
        WebkitAppearance: 'none',
        background: '#ffffff',
        border: '1px solid #d1d5db',
        borderRadius: '5px',
        padding: '4px 24px 4px 8px',
        fontSize: '12px',
        color: '#111827',
        width: '98px',
        height: '30px',
        outline: 'none',
        cursor: 'pointer',
        transition: 'border-color 0.15s',
      }}
      onFocus={e => {
        e.target.style.borderColor = accent;
        e.target.style.boxShadow = `0 0 0 2px ${accent}20`;
      }}
      onBlur={e => {
        e.target.style.borderColor = '#d1d5db';
        e.target.style.boxShadow = 'none';
      }}
    >
      {options.map(o => <option key={o} value={o}>{o}</option>)}
    </select>
    <span style={{
      position: 'absolute',
      right: '8px',
      top: '50%',
      transform: 'translateY(-50%)',
      pointerEvents: 'none',
      color: '#9ca3af',
      fontSize: '9px'
    }}>▼</span>
  </div>
);

// ── Narrow Select (table cell dropdown) ─────────────────────────────────
// ── Narrow Select (Native Browser Arrow) ─────────────────────────────────
const NarrowSelect = ({ options, value, onChange, accent, disabled = false }) => (
  <div style={{ position: 'relative' }}>
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      disabled={disabled}
      style={{
        appearance: 'auto',           // ← Native arrow
        WebkitAppearance: 'auto',
        MozAppearance: 'auto',
        background: '#ffffff',
        border: '1px solid #d1d5db',
        borderRadius: '5px',
        padding: '5px 8px',           // Reduced padding
        fontSize: '12px',
        color: '#111827',
        width: '98px',                // Slightly increased for better look
        height: '30px',
        outline: 'none',
        cursor: disabled ? 'not-allowed' : 'pointer',
      }}
      className={disabled ? 'opacity-60 cursor-not-allowed' : ''}
      onFocus={e => {
        e.target.style.borderColor = accent;
        e.target.style.boxShadow = `0 0 0 2px ${accent}20`;
      }}
      onBlur={e => {
        e.target.style.borderColor = '#d1d5db';
        e.target.style.boxShadow = 'none';
      }}
    >
      {options.map(o => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  </div>
);

// ── Table primitives ──────────────────────────────────────
const Cell = ({ children }) => (
  <td style={{ padding: '8px 6px', borderBottom: '1px solid #f1f5f9', borderRight: '1px solid #f1f5f9', verticalAlign: 'middle' }}>
    {children}
  </td>
);

const HeaderCell = ({ children, last }) => (
  <th style={{
    padding: '11px 6px',
    textAlign: 'left',
    fontSize: '11px',
    fontWeight: '600',
    letterSpacing: '0.07em',
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.85)',
    borderRight: last ? 'none' : '1px solid rgba(255,255,255,0.10)',
    whiteSpace: 'nowrap',
  }}>
    {children}
  </th>
);
const CompactSelect = ({ options, value, onChange, accent, disabled = false }) => (
  <select
    value={value}
    onChange={e => onChange(e.target.value)}
    disabled={disabled}
    style={{
      width: '100%',
      height: '26px',
      padding: '2px 8px',
      fontSize: '12px',
      border: '1px solid #cfd8e3',
      borderRadius: '4px',
      background: '#fff',
      color: '#111827',
      outline: 'none',
      cursor: disabled ? 'not-allowed' : 'pointer',
      opacity: disabled ? 0.6 : 1,
    }}
    onFocus={e => {
      e.target.style.borderColor = accent;
    }}
    onBlur={e => {
      e.target.style.borderColor = '#cfd8e3';
    }}
  >
    {options.map(opt => (
      <option key={opt} value={opt}>
        {opt}
      </option>
    ))}
  </select>
);
const PortLabel = ({ label, index }) => (
  <td style={{
    padding: '10px 16px',
    borderBottom: '1px solid #f1f5f9',
    borderRight: '1px solid #f1f5f9',
    fontWeight: '500',
    fontSize: '13px',
    color: '#374151',
    whiteSpace: 'nowrap',
    width: '1%',
  }}>
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
      <span style={{
        width: '22px', height: '22px', borderRadius: '4px',
        background: '#e5e7eb', color: '#4b5563',
        fontSize: '11px', fontWeight: '600',
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {index}
      </span>
      {label}
    </span>
  </td>
);

// Plain labeled row cell (for tables whose rows are parameters, not ports)
const LabelCell = ({ label }) => (
  <td style={{
    padding: '10px 16px',
    borderBottom: '1px solid #f1f5f9',
    borderRight: '1px solid #f1f5f9',
    fontWeight: '500',
    fontSize: '13px',
    color: '#374151',
    whiteSpace: 'nowrap',
  }}>
    {label}
  </td>
);

// ── Section badge ─────────────────────────────────────────
const SectionBadge = ({ bg, text, label }) => (
  <span style={{
    display: 'inline-block',
    background: bg,
    color: text,
    fontSize: '11px',
    fontWeight: '600',
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    padding: '3px 10px',
    borderRadius: '4px',
    marginLeft: '10px',
    verticalAlign: 'middle',
  }}>
    {label}
  </span>
);

// ── E&M ──────────────────────────────────────────────────
const EandMConfig = () => {
  const ports = [1, 2, 3, 4, 5, 6, 7, 8];
  const [rows, setRows] = useState(() =>
    ports.reduce((acc, p) => ({ ...acc, [p]: { e1: '0', timeslot: '0', inGain: '0dB', outGain: '0dB' } }), {})
  );
  const update = (key, field, val) => setRows(r => ({ ...r, [key]: { ...r[key], [field]: val } }));
  const { header, accent, row } = palette.em;

  return (
    <div style={{ width: '80%', margin: '0 auto', borderRadius: '10px', overflow: 'hidden', border: '1px solid #e2e8f0', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: "'Segoe UI', system-ui, sans-serif" }}>
        <thead>
          <tr style={{ background: header }}>
            <HeaderCell>E&amp;M Port</HeaderCell>
            <HeaderCell>E1 No.</HeaderCell>
            <HeaderCell>Timeslot</HeaderCell>
            <HeaderCell>Input Gain</HeaderCell>
            <HeaderCell last>Output Gain</HeaderCell>
          </tr>
        </thead>
        <tbody>
          {ports.map((p, i) => (
            <tr
              key={p}
              style={{
                background: i % 2 === 0 ? '#ffffff' : row,
                height: '42px'
              }}
            >
              <PortLabel label={`Port ${p}`} index={p} />

              <td style={{ padding: '6px 5px' }}>
                <NarrowSelect options={e1Options} value={rows[p].e1} onChange={v => update(p, 'e1', v)} accent={accent} />
              </td>

              <td style={{ padding: '6px 5px' }}>
                <NarrowSelect options={timeslotOptions} value={rows[p].timeslot} onChange={v => update(p, 'timeslot', v)} accent={accent} />
              </td>

              <td style={{ padding: '6px 5px' }}>
                <NarrowSelect options={inputGainOptions} value={rows[p].inGain} onChange={v => update(p, 'inGain', v)} accent={accent} />
              </td>

              <td style={{ padding: '6px 5px' }}>
                <NarrowSelect options={outputGainOptions} value={rows[p].outGain} onChange={v => update(p, 'outGain', v)} accent={accent} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// ── FXS ───────────────────────────────────────────────
const FXSConfig = () => {
  const [rows, setRows] = useState(() =>
    Array.from({ length: 10 }, (_, i) => ({ port: i + 1, e1: '0', timeslot: '0' }))
  );
  const { header, accent, row } = palette.fxs;

  return (
    <div style={{ width: '45%', margin: '0 auto', borderRadius: '10px', overflow: 'hidden', border: '1px solid #e2e8f0', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: "'Segoe UI', system-ui, sans-serif" }}>
        <thead>
          <tr style={{ background: header }}>
            <HeaderCell>FXS Port</HeaderCell>
            <HeaderCell>E1 No.</HeaderCell>
            <HeaderCell last>Timeslot</HeaderCell>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={r.port}
              style={{
                background: i % 2 === 0 ? '#ffffff' : row,
                height: '42px'
              }}
            >
              <PortLabel label={`Port ${r.port}`} index={r.port} />

              <td style={{ padding: '6px 5px', borderBottom: '1px solid #f1f5f9', borderRight: '1px solid #f1f5f9', verticalAlign: 'middle' }}>
                <NarrowSelect
                  options={e1Options}
                  value={r.e1}
                  onChange={v => setRows(rs => rs.map((x, j) => j === i ? { ...x, e1: v } : x))}
                  accent={accent}
                />
              </td>

              <td style={{ padding: '6px 5px', borderBottom: '1px solid #f1f5f9', borderRight: '1px solid #f1f5f9', verticalAlign: 'middle' }}>
                <NarrowSelect
                  options={timeslotOptions}
                  value={r.timeslot}
                  onChange={v => setRows(rs => rs.map((x, j) => j === i ? { ...x, timeslot: v } : x))}
                  accent={accent}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// ── FXO Config ─────────────────────────────────────────────
const FXOConfig = () => {
  const [rows, setRows] = useState(() =>
    Array.from({ length: 10 }, (_, i) => ({ port: i + 1, e1: '0', timeslot: '0' }))
  );
  const { header, accent, row } = palette.fxs;

  return (
    <div style={{ width: '45%', margin: '0 auto', borderRadius: '10px', overflow: 'hidden', border: '1px solid #e2e8f0', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: "'Segoe UI', system-ui, sans-serif" }}>
        <thead>
          <tr style={{ background: header }}>
            <HeaderCell>FXO Port</HeaderCell>
            <HeaderCell>E1 No.</HeaderCell>
            <HeaderCell last>Timeslot</HeaderCell>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={r.port}
              style={{
                background: i % 2 === 0 ? '#ffffff' : row,
                height: '42px'
              }}
            >
              <PortLabel label={`Port ${r.port}`} index={r.port} />

              <td style={{ padding: '6px 5px', borderBottom: '1px solid #f1f5f9', borderRight: '1px solid #f1f5f9', verticalAlign: 'middle' }}>
                <NarrowSelect
                  options={e1Options}
                  value={r.e1}
                  onChange={v => setRows(rs => rs.map((x, j) => j === i ? { ...x, e1: v } : x))}
                  accent={accent}
                />
              </td>

              <td style={{ padding: '6px 5px', borderBottom: '1px solid #f1f5f9', borderRight: '1px solid #f1f5f9', verticalAlign: 'middle' }}>
                <NarrowSelect
                  options={timeslotOptions}
                  value={r.timeslot}
                  onChange={v => setRows(rs => rs.map((x, j) => j === i ? { ...x, timeslot: v } : x))}
                  accent={accent}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};


const EandMConfig4Port = ({ 
  fetchedRows = null, 
  loading = false, 
  onRefresh, 
  onSave 
}) => {

  const [modemMode, setModemMode] = useState('-Select-');
  const ports = [1, 2, 3, 4];
  const { header, accent, row } = palette.rs232;

  const [editableRows, setEditableRows] = useState({});

  useEffect(() => {
    setEditableRows(fetchedRows || {});
     setModemMode(fetchedRows?.modemMode || '-Select-');
  }, [fetchedRows]);

  const handleChange = (portNo, field, value) => {
    setEditableRows((prev) => ({
      ...prev,
      [portNo]: {
        ...prev[portNo],
        [field]: value,
      },
    }));

    // ✅ Clear error as soon as user picks a value
  if (field === 'modemMode' && value) {
    setErrors((prev) => {
      const updated = { ...prev };
      delete updated[portNo];
      return updated;
    });
  }

  };
 
  const [errors, setErrors] = useState({});

// const handleSave = () => {
//   const newErrors = {};
// //console.log('handleSave called with editableRows:', editableRows); // Debugging line
//   ports.forEach((p) => {
//     const modemMode = editableRows[p]?.modemMode;
//     console.log('modemMode:', modemMode); // Debugging line
//     if (!modemMode || modemMode === '-Select-') {
//       newErrors[p] = 'Please select Master or Slave';      
//     }
//   });
  
//   if (Object.keys(newErrors).length > 0) {    
//     setErrors(newErrors);  // ← show inline errors, don't proceed
//     return;
//   }

//   setErrors({});
//   onSave?.(editableRows);  // ← only fires if all valid
// };

const handleSave = () => {

  if (!modemMode || modemMode === '-Select-') {
    toast.error('Please select Master or Slave');
    return;
  }

  onSave?.({
    rows: editableRows,
    modemMode: modemMode,
  });
};


  return (
    <div>
      <div style={{ marginBottom: '30px' }}>
        <div style={{ marginBottom: '10px' }}>
          {/* <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '600', color: '#1e2530' }}>
            E1 Configuration
          </h3> */}
        </div>

        <div style={{ 
          width: '100%', 
          margin: '0 auto', 
          borderRadius: '10px', 
          overflow: 'hidden', 
          border: '1px solid #e2e8f0', 
          boxShadow: '0 1px 4px rgba(0,0,0,0.06)', 
          position: 'relative',
          opacity: loading ? 0.5 : 1, 
          filter: loading ? 'grayscale(0.2)' : 'none' 
        }}>
          
          {loading && (
            <div style={{
              position: 'absolute',
              inset: 0,
              zIndex: 2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(255,255,255,0.45)',
              backdropFilter: 'blur(1px)',
            }}>
              <div style={{ color: '#0f766e', fontSize: '13px', fontWeight: 600 }}>Loading...</div>
            </div>
          )}

          <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: "'Segoe UI', system-ui, sans-serif" }}>
            <thead>
              <tr style={{ background: header }}>
                <HeaderCell>SPD Port </HeaderCell>
                {/* <HeaderCell>E1 No.</HeaderCell>
                <HeaderCell>Timeslot</HeaderCell> */}
                <HeaderCell>Input Gain</HeaderCell>
                <HeaderCell>Output Gain</HeaderCell>
                <HeaderCell>Running Media</HeaderCell>
                <HeaderCell>Quad Status</HeaderCell>
               {/* <HeaderCell last>Modem Mode</HeaderCell> */}
              </tr>
            </thead>
            <tbody>             
              {ports.map((p, i) => {
                const hasError = !!errors[p];
                const r = editableRows[p] || {};
                return (
                  <tr 
                    key={p} 
                    style={{ 
                      background: i % 2 === 0 ? '#ffffff' : row, 
                      height: '42px' 
                    }}
                  >
                    <PortLabel label={`Port ${p}`} index={p} />

                    {/* <td style={{ padding: '6px 5px' }}>
                      <NarrowSelect options={e1Options} value={r.e1 || "0"} onChange={(v) => handleChange(p, 'e1', v)} accent={accent} disabled={loading} />
                    </td>

                    <td style={{ padding: '6px 5px' }}>
                      <NarrowSelect options={timeslotOptions} value={r.timeslot || "0"} onChange={(v) => handleChange(p, 'timeslot', v)} accent={accent} disabled={loading} />
                    </td> */}

                    <td style={{ padding: '6px 5px' }}>
                      <NarrowSelect options={inputGainOptions} value={r.inGain || '-13dB'} onChange={(v) => handleChange(p, 'inGain', v)} accent={accent} disabled={loading} />
                    </td>

                    <td style={{ padding: '6px 5px' }}>
                      <NarrowSelect options={outputGainOptions} value={r.outGain || '-3dB'} onChange={(v) => handleChange(p, 'outGain', v)} accent={accent} disabled={loading} />
                    </td>

                    {/* Running Media - READ ONLY */}
                    <td style={{ padding: '6px 5px' }}>
                      <NarrowSelect 
                        options={['N/A','QUAD', 'E1_Media']} 
                        value={r.runningMedia || 'QUAD'} 
                        //  onChange={(v) => handleChange(p, 'quadStatus', v)} 
                        accent={accent} 
                        disabled={true} //disabled={loading} 
                      />
                    </td>

                    {/* Quad Status - Editable */}
                    <td style={{ padding: '6px 5px' }}>
                      <NarrowSelect 
                        options={['-Select-','UP', 'DOWN']} 
                        value={r.quadStatus || 'UP'} 
                        //onChange={(v) => handleChange(p, 'quadStatus', v)} 
                        accent={accent} 
                         disabled={true} // disabled={loading} 
                      />
                    </td>

                    {/* Modem Mode - Editable */}
                    {/* <td style={{ padding: '6px 5px' }}>
                      <NarrowSelect 
                        options={['-Select-','Master', 'Slave']} 
                        value={r.modemMode || 'Master'} 
                        onChange={(v) => handleChange(p, 'modemMode', v)} 
                        accent={accent} 
                        disabled={loading} 
                      />
                    </td> */}
                    {/* <td style={{ padding: '3px 2px' }}>
                    <div style={{
                      padding: '3px 2px',
                      border: hasError ? '1.5px solid #ef4444' : '1.5px solid transparent',
                      borderRadius: '5px',
                      transition: 'border-color 0.2s',
                    }}>   
                      <NarrowSelect 
                        options={['-Select-','Master', 'Slave']} 
                        value={r.modemMode || '-Select-'}
                        onChange={(v) => handleChange(p, 'modemMode', v)} 
                        accent={accent} 
                        disabled={loading}
                        style={{
                          border: hasError ? '1.5px solid #ef4444' : undefined,
                          borderRadius: '4px',
                        }}
                      />
                    </div>
                  </td> */}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>


<div style={{
  marginTop: '16px',
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
  padding: '10px 14px',
  background: '#f8fafc',
  border: '1px solid #e2e8f0',
  borderRadius: '8px',
}}>
  <span style={{
    fontSize: '13px',
    fontWeight: 600,
    color: '#374151',
    minWidth: '100px',
  }}>
    Quad Mode
  </span>

  <NarrowSelect
    options={['-Select-', 'Master', 'Slave']}
    value={modemMode}
    onChange={setModemMode}
    accent={accent}
    disabled={loading}
  />
</div>


      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px' }}>
        <ActionButton variant="secondary" icon={<RefreshIcon />} onClick={onRefresh}>
          Refresh
        </ActionButton>
        <ActionButton variant="primary" icon={<SaveIcon />} onClick={handleSave} > 
        {/* onClick={() => onSave?.(editableRows)} > */}
          Save
        </ActionButton>
      </div>
    </div>
  );
};

// ── E&M Interface 8 Port Config ─────────────────────
const EandMInterfaceConfig = ({ fetchedRows = null, loading = false, onRefresh, onSave }) => {
  const ports = [1, 2, 3, 4, 5, 6, 7, 8];
  const { header, accent, row } = palette.em;
  const [editableRows, setEditableRows] = useState({});

  useEffect(() => {
    setEditableRows(fetchedRows || {});
  }, [fetchedRows]);

  const handleGainChange = (portNo, field, value) => {
    setEditableRows((prev) => ({
      ...prev,
      [portNo]: {
        ...prev[portNo],
        [field]: value,
      },
    }));
  };

  return (
    <div>
      <div style={{ marginBottom: '30px' }}>
        <div style={{ marginBottom: '10px' }}>
          {/* <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '600', color: '#1e2530' }}>E1 Configuration</h3> */}
        </div>
        <div style={{ width: '80%', margin: '0 auto', borderRadius: '10px', overflow: 'hidden', border: '1px solid #e2e8f0', boxShadow: '0 1px 4px rgba(0,0,0,0.06)', position: 'relative', opacity: loading ? 0.5 : 1, filter: loading ? 'grayscale(0.2)' : 'none' }}>
          {loading && (
            <div style={{
              position: 'absolute',
              inset: 0,
              zIndex: 2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(255,255,255,0.45)',
              backdropFilter: 'blur(1px)',
            }}>
              <div style={{ color: '#0f766e', fontSize: '13px', fontWeight: 600 }}>Loading...</div>
            </div>
          )}
          <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: "'Segoe UI', system-ui, sans-serif" }}>
            <thead>
              <tr style={{ background: header }}>
                <HeaderCell>E&amp;M Interface Port</HeaderCell>
                
                {/* Commented Out - Temporarily Hidden */}
                {/* <HeaderCell>E1 No.</HeaderCell>
                <HeaderCell>Timeslot</HeaderCell> */}

                <HeaderCell>Input Gain</HeaderCell>
                <HeaderCell last>Output Gain</HeaderCell>
              </tr>
            </thead>
            <tbody>
              {ports.map((p, i) => (
                <tr key={p} style={{ background: i % 2 === 0 ? '#ffffff' : row, height: '42px' }}>
                  <PortLabel label={`Port ${p}`} index={p} />
                  
                  {/* Commented Out */}
                  {/* <td style={{ padding: '6px 5px' }}>
                    <NarrowSelect options={e1Options} value="0" onChange={() => {}} accent={accent} disabled />
                  </td>
                  <td style={{ padding: '6px 5px' }}>
                    <NarrowSelect options={timeslotOptions} value="0" onChange={() => {}} accent={accent} disabled />
                  </td> */}

                  <td style={{ padding: '6px 5px' }}>
                    <NarrowSelect
                      options={inputGainOptions}
                      value={editableRows?.[p]?.inGain ?? ''}
                      onChange={(value) => handleGainChange(p, 'inGain', value)}
                      accent={accent}
                      disabled={loading}
                    />
                  </td>
                  <td style={{ padding: '6px 5px' }}>
                    <NarrowSelect
                      options={outputGainOptions}
                      value={editableRows?.[p]?.outGain ?? ''}
                      onChange={(value) => handleGainChange(p, 'outGain', value)}
                      accent={accent}
                      disabled={loading}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px', width: '80%', marginLeft: 'auto', marginRight: 'auto' }}>
        <ActionButton variant="secondary" icon={<RefreshIcon />} onClick={onRefresh}>
          Refresh
        </ActionButton>
        <ActionButton variant="primary" icon={<SaveIcon />} onClick={() => onSave?.(editableRows)}>
          Save
        </ActionButton>
      </div>
    </div>
  );
};

// ── E&M Inter Config ─────────────────────────────
const EandMQuad4Config = () => {
  const ports = [1, 2, 3, 4, 5, 6, 7, 8];
  const [rows, setRows] = useState(() =>
    ports.reduce((acc, p) => ({ ...acc, [p]: { e1: '0', timeslot: '0', inGain: '0dB', outGain: '0dB' } }), {})
  );
  const update = (key, field, val) => setRows(r => ({ ...r, [key]: { ...r[key], [field]: val } }));
  const { header, accent, row } = palette.em;

  return (
    <div style={{ width: '80%', margin: '0 auto', borderRadius: '10px', overflow: 'hidden', border: '1px solid #e2e8f0', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: "'Segoe UI', system-ui, sans-serif" }}>
        <thead>
          <tr style={{ background: header }}>
            <HeaderCell>E&amp;M Inter Port</HeaderCell>
            <HeaderCell>E1 No.</HeaderCell>
            <HeaderCell>Timeslot</HeaderCell>
            <HeaderCell>Input Gain</HeaderCell>
            <HeaderCell last>Output Gain</HeaderCell>
          </tr>
        </thead>
        <tbody>
          {ports.map((p, i) => (
            <tr
              key={p}
              style={{
                background: i % 2 === 0 ? '#ffffff' : row,
                height: '42px'
              }}
            >
              <PortLabel label={`Port ${p}`} index={p} />

              <td style={{ padding: '6px 5px' }}>
                <NarrowSelect options={e1Options} value={rows[p].e1} onChange={v => update(p, 'e1', v)} accent={accent} />
              </td>

              <td style={{ padding: '6px 5px' }}>
                <NarrowSelect options={timeslotOptions} value={rows[p].timeslot} onChange={v => update(p, 'timeslot', v)} accent={accent} />
              </td>

              <td style={{ padding: '6px 5px' }}>
                <NarrowSelect options={inputGainOptions} value={rows[p].inGain} onChange={v => update(p, 'inGain', v)} accent={accent} />
              </td>

              <td style={{ padding: '6px 5px' }}>
                <NarrowSelect options={outputGainOptions} value={rows[p].outGain} onChange={v => update(p, 'outGain', v)} accent={accent} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// ── FXO/FXS Config  ─────────────────────
const FXOFXSConfig4Port = () => {
  const [rows, setRows] = useState(() =>
    Array.from({ length: 8 }, (_, i) => ({
      port: i + 1,
      e1: '0',
      timeslot: '0'
    }))
  );

  const { header, accent, row } = palette.fxs;

  return (
    <div style={{ width: '45%', margin: '0 auto', borderRadius: '10px', overflow: 'hidden', border: '1px solid #e2e8f0', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: "'Segoe UI', system-ui, sans-serif" }}>
        <thead>
          <tr style={{ background: header }}>
            <HeaderCell>FXO / FXS Port</HeaderCell>
            <HeaderCell>E1 No.</HeaderCell>
            <HeaderCell last>Timeslot</HeaderCell>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={r.port}
              style={{
                background: i % 2 === 0 ? '#ffffff' : row,
                height: '42px'
              }}
            >
              <PortLabel label={`Port ${r.port}`} index={r.port} />

              <td style={{ padding: '6px 5px' }}>
                <NarrowSelect
                  options={e1Options}
                  value={r.e1}
                  onChange={v => setRows(rs => rs.map((x, j) => j === i ? { ...x, e1: v } : x))}
                  accent={accent}
                />
              </td>

              <td style={{ padding: '6px 5px' }}>
                <NarrowSelect
                  options={timeslotOptions}
                  value={r.timeslot}
                  onChange={v => setRows(rs => rs.map((x, j) => j === i ? { ...x, timeslot: v } : x))}
                  accent={accent}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// ── FXO Conn Config ─────────────────────────────
const E1Config = () => {
  const ports = [1, 2, 3, 4];
  const [rows, setRows] = useState(() =>
    ports.reduce((acc, p) => ({ ...acc, [p]: { e1: '0', timeslot: '0', inGain: '0dB', outGain: '0dB' } }), {})
  );
  const update = (key, field, val) => setRows(r => ({ ...r, [key]: { ...r[key], [field]: val } }));
  const { header, accent, row } = palette.fxs;

  return (
    <div style={{ width: '80%', margin: '0 auto', borderRadius: '10px', overflow: 'hidden', border: '1px solid #e2e8f0', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: "'Segoe UI', system-ui, sans-serif" }}>
        <thead>
          <tr style={{ background: header }}>
            <HeaderCell>FXO Conn Port</HeaderCell>
            <HeaderCell>E1 No.</HeaderCell>
            <HeaderCell>Timeslot</HeaderCell>
            <HeaderCell>Input Gain</HeaderCell>
            <HeaderCell last>Output Gain</HeaderCell>
          </tr>
        </thead>
        <tbody>
          {ports.map((p, i) => (
            <tr
              key={p}
              style={{
                background: i % 2 === 0 ? '#ffffff' : row,
                height: '42px'
              }}
            >
              <PortLabel label={`Port ${p}`} index={p} />

              <td style={{ padding: '6px 5px' }}>
                <NarrowSelect options={e1Options} value={rows[p].e1} onChange={v => update(p, 'e1', v)} accent={accent} />
              </td>

              <td style={{ padding: '6px 5px' }}>
                <NarrowSelect options={timeslotOptions} value={rows[p].timeslot} onChange={v => update(p, 'timeslot', v)} accent={accent} />
              </td>

              <td style={{ padding: '6px 5px' }}>
                <NarrowSelect options={inputGainOptions} value={rows[p].inGain} onChange={v => update(p, 'inGain', v)} accent={accent} />
              </td>

              <td style={{ padding: '6px 5px' }}>
                <NarrowSelect options={outputGainOptions} value={rows[p].outGain} onChange={v => update(p, 'outGain', v)} accent={accent} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// ── 2E1 Config  ──────────────────────────────────────────
const TwoE1Config = ({ fetchedRows = null, loading = false, onRefresh, onSave }) => {
  const [config, setConfig] = useState(null);

  useEffect(() => {
    if (fetchedRows && Object.keys(fetchedRows).length > 0) {
      setConfig(fetchedRows);
    } else {
      setConfig(null);
    }
  }, [fetchedRows]);

  const activeConfig = (fetchedRows && Object.keys(fetchedRows).length > 0)
    ? (config ?? fetchedRows)
    : null;

  const update = (field, val) => setConfig(c => ({ ...(c ?? fetchedRows), [field]: val }));

  const { header, accent, row } = palette.em;
  const isLoading = loading || !activeConfig;

  return (
    <div>
      <div
        style={{
          width: '62%',
          margin: '0 auto',
          borderRadius: '8px',
          overflow: 'hidden',
          border: '1px solid #dbe3ea',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
          position: 'relative',
          opacity: isLoading ? 0.5 : 1,
          filter: isLoading ? 'grayscale(0.2)' : 'none',
        }}
      >
      {isLoading && (
        <div style={{
          position: 'absolute',
          inset: 0,
          zIndex: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'rgba(255,255,255,0.45)',
          backdropFilter: 'blur(1px)',
        }}>
          <div style={{ color: '#0f766e', fontSize: '13px', fontWeight: 600 }}>Loading...</div>
        </div>
      )}
      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          fontFamily: "'Segoe UI', system-ui, sans-serif",
          fontSize: '12px',
        }}
      >
        <thead>
          <tr style={{ background: header }}>
            <HeaderCell>Parameter</HeaderCell>
            <HeaderCell last>Value</HeaderCell>
          </tr>
        </thead>

        <tbody>
          {/* Port 1 */}
          <tr style={{ background: '#fff', height: '34px' }}>
            <LabelCell label="E1 Port1 Framing" />
            <td style={{ padding: '4px 8px' }}>
              <CompactSelect
                options={['Unframe', 'PCM31', 'PCM30']}
                value={activeConfig?.port1Framing ?? ''}
                onChange={v => update('port1Framing', v)}
                accent={accent}
                disabled={isLoading}
              />
            </td>
          </tr>

          <tr style={{ background: row, height: '34px' }}>
            <LabelCell label="E1 Port1 Speed" />
            <td style={{ padding: '4px 8px' }}>
              <CompactSelect
                options={scadaSpeedOptions}
                value={activeConfig?.port1Speed ?? ''}
                onChange={v => update('port1Speed', v)}
                accent={accent}
                disabled={isLoading}
              />
            </td>
          </tr>

          <tr style={{ background: '#fff', height: '34px' }}>
            <LabelCell label="E1 Port1 CRC" />
            <td style={{ padding: '4px 8px' }}>
              <CompactSelect
                options={['Disabled', 'Enabled']}
                value={activeConfig?.port1CRC ?? ''}
                onChange={v => update('port1CRC', v)}
                accent={accent}
                disabled={isLoading}
              />
            </td>
          </tr>

          <tr style={{ background: row, height: '34px' }}>
            <LabelCell label="E1 Port1 Clock" />
            <td style={{ padding: '4px 8px' }}>
              <CompactSelect
                options={['Int Clk', 'Rec from E1']}
                value={activeConfig?.port1Clock ?? ''}
                onChange={v => update('port1Clock', v)}
                accent={accent}
                disabled={isLoading}
              />
            </td>
          </tr>

          {/* Port 2 */}
          <tr style={{ background: '#fff', height: '34px' }}>
            <LabelCell label="E1 Port2 Framing" />
            <td style={{ padding: '4px 8px' }}>
              <CompactSelect
                options={['Unframe', 'PCM31', 'PCM30']}
                value={activeConfig?.port2Framing ?? ''}
                onChange={v => update('port2Framing', v)}
                accent={accent}
                disabled={isLoading}
              />
            </td>
          </tr>

          <tr style={{ background: row, height: '34px' }}>
            <LabelCell label="E1 Port2 Speed" />
            <td style={{ padding: '4px 8px' }}>
              <CompactSelect
                options={scadaSpeedOptions}
                value={activeConfig?.port2Speed ?? ''}
                onChange={v => update('port2Speed', v)}
                accent={accent}
                disabled={isLoading}
              />
            </td>
          </tr>

          <tr style={{ background: '#fff', height: '34px' }}>
            <LabelCell label="E1 Port2 CRC" />
            <td style={{ padding: '4px 8px' }}>
              <CompactSelect
                options={['Disabled', 'Enabled']}
                value={activeConfig?.port2CRC ?? ''}
                onChange={v => update('port2CRC', v)}
                accent={accent}
                disabled={isLoading}
              />
            </td>
          </tr>

          <tr style={{ background: row, height: '34px' }}>
            <LabelCell label="E1 Port2 Clock" />
            <td style={{ padding: '4px 8px' }}>
              <CompactSelect
                options={['Int Clk', 'Rec from E1']}
                value={activeConfig?.port2Clock ?? ''}
                onChange={v => update('port2Clock', v)}
                accent={accent}
                disabled={isLoading}
              />
            </td>
          </tr>

          {/* Device Priority */}
          <tr style={{ background: '#fff', height: '34px' }}>
            <LabelCell label="Device Priority" />
            <td style={{ padding: '4px 8px' }}>
              <input
                type="number"
                value={activeConfig?.devicePriority ?? ''}
                onChange={e => update('devicePriority', e.target.value)}
                disabled={isLoading}
                step={4096}
                min={0}
                max={32768}
                style={{
                  width: '90px',
                  height: '26px',
                  padding: '2px 8px',
                  fontSize: '12px',
                  color: '#111827',
                  border: '1px solid #cfd8e3',
                  borderRadius: '4px',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
                onFocus={e => {
                  e.target.style.borderColor = accent;
                }}
                onBlur={e => {
                  e.target.style.borderColor = '#cfd8e3';
                }}
              />
            </td>
          </tr>
        </tbody>
      </table>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px', width: '62%', marginLeft: 'auto', marginRight: 'auto' }}>
        <ActionButton
          variant="secondary"
          icon={<RefreshIcon />}
          onClick={onRefresh}
        >
          Refresh
        </ActionButton>
        <ActionButton
          variant="primary"
          icon={<SaveIcon />}
          onClick={() => onSave?.(activeConfig)}
        >
          Save
        </ActionButton>
      </div>
    </div>
  );
};


const RSTPConfig = ({
  fetchedRows = null,
  loading = false,
  onRefresh,
  onSave,
}) => {
  const { header, accent, row } = palette.em;

  const [config, setConfig] = useState({
    ethSpeed: '',
    startingTS: '',
    e1Channel: '',
    rstpState: 'DISABLE',
    port1Protection: 'DISABLE',
    port2Protection: 'DISABLE',
    port3Protection: 'DISABLE',
    devicePriority: '4096',
  });

  useEffect(() => {
    if (fetchedRows && Object.keys(fetchedRows).length > 0) {
      setConfig({
        ethSpeed: fetchedRows.ethSpeed || '',
        startingTS: String(fetchedRows.startingTS ?? ''),
        e1Channel: String(fetchedRows.e1Channel ?? ''),
        rstpState: fetchedRows.rstpState || 'DISABLE',
        port1Protection: fetchedRows.port1Protection || 'DISABLE',
        port2Protection: fetchedRows.port2Protection || 'DISABLE',
        port3Protection: fetchedRows.port3Protection || 'DISABLE',
        devicePriority: String(fetchedRows.devicePriority || '4096'),
      });
    }
  }, [fetchedRows]);

  const update = (field, val) => setConfig(c => ({ ...c, [field]: val }));

  const isLoading = loading;

  const speedOptions = scadaSpeedOptions;
  const tsOptions = Array.from({ length: 32 }, (_, i) => String(i));
  const priorityOptions = Array.from({ length: 9 }, (_, i) => String(i * 4096));

  return (
    <div style={{ position: 'relative' }}>
      {isLoading && (
        <div style={{
          position: 'absolute',
          inset: 0,
          zIndex: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'rgba(255,255,255,0.45)',
          backdropFilter: 'blur(1px)',
        }}>
          <div style={{ color: '#0f766e', fontSize: '13px', fontWeight: 600 }}>Loading...</div>
        </div>
      )}

      <div style={{
        width: '62%',
        margin: '0 auto',
        borderRadius: '8px',
        overflow: 'hidden',
        border: '1px solid #dbe3ea',
        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
        opacity: isLoading ? 0.6 : 1,
      }}>
        <table style={{
          width: '100%',
          borderCollapse: 'collapse',
          fontFamily: "'Segoe UI', system-ui, sans-serif",
          fontSize: '12px',
        }}>
          <thead>
            <tr style={{ background: header }}>
              <HeaderCell>Parameter</HeaderCell>
              <HeaderCell last>Value</HeaderCell>
            </tr>
          </thead>

          <tbody>
            {/* Speed */}
            <tr style={{ background: '#ffffff', height: '34px' }}>
              <LabelCell label="Speed [Kbps]" />
              <td style={{ padding: '4px 8px' }}>
                <CompactSelect
                  options={speedOptions}
                  value={config.ethSpeed}
                  onChange={() => {}}
                  accent={accent}
                  disabled={true}
                />
              </td>
            </tr>

            {/* Starting TS */}
            <tr style={{ background: row, height: '34px' }}>
              <LabelCell label="Starting TS" />
              <td style={{ padding: '4px 8px' }}>
                <CompactSelect
                  options={tsOptions}
                  value={config.startingTS}
                  onChange={() => {}}
                  accent={accent}
                  disabled={true}
                />
              </td>
            </tr>

            {/* E1 Channel */}
            <tr style={{ background: '#ffffff', height: '34px' }}>
              <LabelCell label="E1 Channel No." />
              <td style={{ padding: '4px 8px' }}>
                <CompactSelect
                  options={['0','1','2','3','4','5','6','7','8']}
                  value={config.e1Channel}
                  onChange={() => {}}
                  accent={accent}
                  disabled={true}
                />
              </td>
            </tr>

            {/* RSTP State */}
            <tr style={{ background: row, height: '34px' }}>
              <LabelCell label="RSTP State" />
              <td style={{ padding: '4px 8px' }}>
                <CompactSelect
                  options={['ENABLE', 'DISABLE']}
                  value={config.rstpState}
                  onChange={v => update('rstpState', v)}
                  accent={accent}
                  disabled={isLoading}
                />
              </td>
            </tr>

            {/* Port Protections */}
            <tr style={{ background: '#ffffff', height: '34px' }}>
              <LabelCell label="Port 1 Protection" />
              <td style={{ padding: '4px 8px' }}>
                <CompactSelect options={['ENABLE', 'DISABLE']} value={config.port1Protection} onChange={v => update('port1Protection', v)} accent={accent} disabled={isLoading} />
              </td>
            </tr>

            <tr style={{ background: row, height: '34px' }}>
              <LabelCell label="Port 2 Protection" />
              <td style={{ padding: '4px 8px' }}>
                <CompactSelect options={['ENABLE', 'DISABLE']} value={config.port2Protection} onChange={v => update('port2Protection', v)} accent={accent} disabled={isLoading} />
              </td>
            </tr>

            <tr style={{ background: '#ffffff', height: '34px' }}>
              <LabelCell label="Port 3 Protection" />
              <td style={{ padding: '4px 8px' }}>
                <CompactSelect options={['ENABLE', 'DISABLE']} value={config.port3Protection} onChange={v => update('port3Protection', v)} accent={accent} disabled={isLoading} />
              </td>
            </tr>

            {/* Device Priority Dropdown */}
            <tr style={{ background: row, height: '34px' }}>
              <LabelCell label="Device Priority" />
              <td style={{ padding: '4px 8px' }}>
                <CompactSelect
                  options={Array.from({ length: 9 }, (_, i) => String(i * 4096))}
                  value={config.devicePriority}
                  onChange={v => update('devicePriority', v)}
                  accent={accent}
                  disabled={isLoading}
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Refresh + Save Buttons */}
      <div style={{
        display: 'flex',
        justifyContent: 'flex-end',
        gap: '10px',
        marginTop: '18px',
        width: '62%',
        marginLeft: 'auto',
        marginRight: 'auto'
      }}>
        <ActionButton
          variant="secondary"
          icon={<RefreshIcon />}
          onClick={onRefresh}
        >
          Refresh
        </ActionButton>
        <ActionButton
          variant="primary"
          icon={<SaveIcon />}
          onClick={() => onSave?.(config)}
        >
          Save
        </ActionButton>
      </div>
    </div>
  );
};


const RS232Config = ({
  fetchedRows = null,
  loading = false,
  onRefresh,
}) => {
  const { header, accent, row } = palette.rs232;

  const [config, setConfig] = useState({
    speed: '',
    startingTS: '',
    e1Channel: '',
  });

  useEffect(() => {
    if (fetchedRows && Object.keys(fetchedRows).length > 0) {
      setConfig({
        speed: fetchedRows.speed || '',
        startingTS: String(fetchedRows.startingTS ?? ''),   // ← Fixed: allow 0
        e1Channel: String(fetchedRows.e1Channel ?? ''),    // ← Fixed: allow 0
      });
    }
  }, [fetchedRows]);

  const isLoading = loading;

  const speedOptions = scadaSpeedOptions;

  const tsOptions = Array.from({ length: 32 }, (_, i) => String(i)); // 0 to 31

  return (
    <div style={{ position: 'relative' }}>
      {isLoading && (
        <div style={{
          position: 'absolute',
          inset: 0,
          zIndex: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'rgba(255,255,255,0.45)',
          backdropFilter: 'blur(1px)',
        }}>
          <div style={{ color: '#0f766e', fontSize: '13px', fontWeight: 600 }}>Loading...</div>
        </div>
      )}

      <div
        style={{
          width: '62%',
          margin: '0 auto',
          borderRadius: '8px',
          overflow: 'hidden',
          border: '1px solid #dbe3ea',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
          opacity: isLoading ? 0.6 : 1,
        }}
      >
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontFamily: "'Segoe UI', system-ui, sans-serif",
            fontSize: '12px',
          }}
        >
          <thead>
            <tr style={{ background: header }}>
              <HeaderCell>Parameter</HeaderCell>
              <HeaderCell last>Value</HeaderCell>
            </tr>
          </thead>

          <tbody>
            <tr style={{ background: '#ffffff', height: '34px' }}>
              <LabelCell label="Speed [Kbps]" />
              <td style={{ padding: '4px 8px' }}>
                <CompactSelect
                  options={speedOptions}
                  value={config.speed}
                  onChange={() => {}}
                  accent={accent}
                  disabled={true}
                />
              </td>
            </tr>

            <tr style={{ background: row, height: '34px' }}>
              <LabelCell label="Starting TS" />
              <td style={{ padding: '4px 8px' }}>
                <CompactSelect
                  options={tsOptions}                    // Now includes "0"
                  value={config.startingTS}
                  onChange={() => {}}
                  accent={accent}
                  disabled={true}
                />
              </td>
            </tr>

            <tr style={{ background: '#ffffff', height: '34px' }}>
              <LabelCell label="E1 Channel No." />
              <td style={{ padding: '4px 8px' }}>
                <CompactSelect
                  options={['0', '1', '2', '3', '4']}     // Include 0
                  value={config.e1Channel}
                  onChange={() => {}}
                  accent={accent}
                  disabled={true}
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Only Refresh Button */}
      <div style={{
        display: 'flex',
        justifyContent: 'flex-end',
        gap: '10px',
        marginTop: '18px',
        width: '62%',
        marginLeft: 'auto',
        marginRight: 'auto'
      }}>
        <ActionButton
          variant="secondary"
          icon={<RefreshIcon />}
          onClick={onRefresh}
        >
          Refresh
        </ActionButton>
      </div>
    </div>
  );
};

// ── Component Mapping (Must match CARD_TYPE_MAP values) ─────────────────────
const CardComponentMap = {
  'ScadaEth': TwoE1Config,
  'FXO4FXSPanel': FXOFXSConfig4Port,
  'EM': EandMConfig,
  'EM4Quad': EandMConfig4Port,           // or EandMQuad4Config if you prefer
  'V35': () => <div style={{ padding: '60px', textAlign: 'center', color: '#64748b' }}>V.35 Configuration (Coming Soon)</div>,
  'RSTP': RSTPConfig,
  'FXO': FXOConfig,
  'FXS': FXSConfig,
  'EMInterface': EandMInterfaceConfig,
  'RS232': RS232Config,
  'NoCard': () => (
    <div style={{ textAlign: 'center', padding: '80px 20px', color: '#64748b' }}>
      <h3>No Card Installed</h3>
      <p>This slot is currently empty.</p>
    </div>
  ),
};


// ── Icons ─────────────────────────────────────────────────
const SaveIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 6L9 17l-5-5" />
  </svg>
);

const RefreshIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12a9 9 0 1 1-2.64-6.36" />
    <polyline points="21 3 21 9 15 9" />
  </svg>
);

// ── Action button (replaces the old absolutely-positioned Tailwind buttons) ──
const ActionButton = ({ children, icon, variant = 'secondary', onClick }) => {
  const variants = {
    primary:   { bg: '#039696', bgHover: '#027f7f', text: '#ffffff', border: '1px solid #039696' },
    secondary: { bg: '#ffffff', bgHover: '#f8fafc', text: '#334155', border: '1px solid #d1d5db' },
    danger:    { bg: '#ffffff', bgHover: '#fef2f2', text: '#dc2626', border: '1px solid #fecaca' },
  };
  const v = variants[variant];
  return (
    <button
      onClick={onClick}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '9px 16px',
        fontSize: '13px',
        fontWeight: '600',
        color: v.text,
        background: v.bg,
        border: v.border,
        borderRadius: '8px',
        cursor: 'pointer',
        transition: 'background 0.15s, transform 0.05s',
        whiteSpace: 'nowrap',
      }}
      onMouseEnter={e => { e.currentTarget.style.background = v.bgHover; }}
      onMouseLeave={e => { e.currentTarget.style.background = v.bg; }}
      onMouseDown={e => { e.currentTarget.style.transform = 'scale(0.97)'; }}
      onMouseUp={e => { e.currentTarget.style.transform = 'scale(1)'; }}
    >
      {icon}
      {children}
    </button>
  );
};

// ── Slot picker (bigger sibling of Select, same visual language) ─────────
const SlotSelect = ({ value, onChange, children }) => (
  <div style={{ position: 'relative', width: '380px', maxWidth: '100%' }}>
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      style={{
        appearance: 'none',
        WebkitAppearance: 'none',
        width: '100%',
        padding: '12px 40px 12px 14px',
        fontSize: '14px',
        color: '#111827',
        background: '#ffffff',
        border: '1px solid #d1d5db',
        borderRadius: '8px',
        outline: 'none',
        cursor: 'pointer',
        boxShadow: '0 1px 2px rgba(15,23,42,0.04)',
        transition: 'border-color 0.15s, box-shadow 0.15s',
      }}
      onFocus={e => { e.target.style.borderColor = '#039696'; e.target.style.boxShadow = '0 0 0 3px rgba(3,150,150,0.12)'; }}
      onBlur={e => { e.target.style.borderColor = '#d1d5db'; e.target.style.boxShadow = '0 1px 2px rgba(15,23,42,0.04)'; }}
    >
      {children}
    </select>
    <span style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: '#9ca3af', fontSize: '10px' }}>▼</span>
  </div>
);

// ── Main Component ──────────────────────────────────────────────────
function TansyLiteSlotConfiguration() {
  const [nodeData, setNodeData] = useState(null);
  const [slotData, setSlotData] = useState({});
  const [activeSlot, setActiveSlot] = useState('');
  const [em4QuadRows, setEm4QuadRows] = useState({});
  const [em4QuadLoading, setEm4QuadLoading] = useState(false);
  const [scadaEthRows, setScadaEthRows] = useState({});
  const [scadaEthLoading, setScadaEthLoading] = useState(false);
  const [emInterfaceRows, setEmInterfaceRows] = useState({});
  const [emInterfaceLoading, setEmInterfaceLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [rs232Rows, setRs232Rows] = useState({});
  const [rs232Loading, setRs232Loading] = useState(false);

  const [rstpRows, setRstpRows] = useState({});
  const [rstpLoading, setRstpLoading] = useState(false);
   
// const [modemMode, setModemMode] = useState('-Select-');

  const fetchData = async (nodeIdParam, isManual = false) => {
    if (!nodeIdParam) {
      setError("❌ nodesnum parameter is missing in URL");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await axios.get(`${API_BASE_URL}/api/hierarchical-data/${nodeIdParam}`, { withCredentials: true });
      setNodeData(res.data);

      const nodeDetails = res.data;

      const slotInfoRes = await axios.post(
        `${API_BASE_URL}/api/snmp/get-data`,
        {
          ip: nodeDetails.ip_address || nodeDetails.ip,
          community: nodeDetails.community || nodeDetails.snmp_community,
          deviceType: nodeDetails.device_model || nodeDetails.model || nodeDetails.deviceType,
          category: 'timeslot_mapping',
          oidKeys: ['slot1_info','slot2_info','slot3_info','slot4_info','slot5_info','slot6_info','slot7_info','slot8_info'],
        },
        { withCredentials: true }
      );

      const results = slotInfoRes.data?.results || slotInfoRes.data?.data || slotInfoRes.data || {};

      const newSlotData = {};
      for (let i = 1; i <= 8; i++) {
        const val = results[`slot${i}_info`];
        newSlotData[`slot${i}_info`] = val ? parseInt(val, 10) : 15;
      }

      setSlotData(newSlotData);

    } catch (err) {
      console.error(err);
      setError("Failed to load slot information");
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  // Initial Load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    
    // Check both possible parameter names
    const nodeIdParam = params.get('nodesnum') || params.get('node');

    // console.log("🔍 Full URL:", window.location.href);
    // console.log("🔑 nodesnum =", params.get('nodesnum'));
    // console.log("🔑 node =", params.get('node'));
    // console.log("✅ Final nodeIdParam used:", nodeIdParam);

    if (nodeIdParam) {
      fetchData(nodeIdParam);
    } else {
      setError("Missing node ID in URL. Use ?node=59 or ?nodesnum=59");
      setLoading(false);
    }
  }, []);

  const loadEm4QuadRowsForSlot = async (slotNumber, cardNameOverride = null) => {
    if (!nodeData || !slotNumber) {
      setEm4QuadRows({});
      setEm4QuadLoading(false);
      return;
    }
    let loadedModemMode = '-Select-';
    const slotKey = `slot${slotNumber}_info`;
    const cardTypeValueForSlot = slotData[slotKey];
    const cardNameForSlot = cardNameOverride || (cardTypeValueForSlot ? CARD_TYPE_MAP[cardTypeValueForSlot] : null);

    if (cardNameForSlot !== 'EM4Quad') {
      setEm4QuadRows({});
      setEm4QuadLoading(false);
      return;
    }

    setEm4QuadLoading(true);

    try {
      const nodeDetails = getNodeDetails(nodeData);

      await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ...nodeDetails,
          category: 'Slot_info',
          operations: [{ oidKey: 'Slot_no', value: slotNumber, type: 'integer' }],
        },
        { withCredentials: true }
      );

      const nextRows = {};

      for (let portNo = 1; portNo <= 4; portNo++) {
        await axios.post(
          `${API_BASE_URL}/api/snmp/set`,
          {
            ...nodeDetails,
            category: 'Slot_info',
            operations: [{ oidKey: 'PortNo', value: portNo, type: 'integer' }],
          },
          { withCredentials: true }
        );

        const res = await axios.post(
          `${API_BASE_URL}/api/snmp/get-data`,
          {
            ...nodeDetails,
            category: 'Slot_info',
            oidKeys: [
              'EnMInputGain', 
              'EnMOutputGain',
              'EnMRunningMedia',
              'EnMQuadStatus',
              'EnMQuadMode'
            ],
          },
          { withCredentials: true }
        );

        const results = res.data?.results || {};
//  console.log("quadStatusMap[Number(results.EnMQuadStatus).",quadStatusMap[Number(results.EnMQuadStatus)]);
//  console.log("quadStatusMap[Number(results.EnMQuadStatus).",modemModeMap[Number(results.EnMQuadMode)]);
//  console.log("quadStatusMap[Number(results.EnMQuadStatus).",quadStatusMap[Number(results.EnMQuadStatus)]);
//  console.log("quadStatusMap[Number(results.EnMQuadStatus).",quadStatusMap[Number(results.EnMQuadStatus)]);
        nextRows[portNo] = {
          inGain: formatGain(results.EnMInputGain, inputGainMap, '-13dB'),
          outGain: formatGain(results.EnMOutputGain, outputGainMap, '-3dB'),
          
          
          // New fields
          runningMedia: runningMediaMap[Number(results.EnMRunningMedia)] ?? "Unknown",
          quadStatus: quadStatusMap[Number(results.EnMQuadStatus)] ?? "Unknown",
         // modemMode: modemModeMap[Number(results.EnMQuadMode)] ?? "Unknown",
      
       
        
         // runningMedia: runningMediaMap[Number(results.EnMRunningMedia)] || 'QUAD',
          // quadStatus: quadStatusMap[Number(results.EnMQuadStatus)] || 'UP',
          // modemMode: modemModeMap[Number(results.EnMQuadMode)] || 'Master',
        };
        if (portNo === 1) {
            loadedModemMode = modemModeMap[Number(results.EnMQuadMode)] ?? '-Select-';
          }
      }

      // setEm4QuadRows(nextRows);
      setEm4QuadRows({
  ...nextRows,
  modemMode: loadedModemMode,
});
      console.log('[EM4Quad] Load complete:', nextRows);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load EM4Quad configuration');
      setEm4QuadRows({});
    } finally {
      setEm4QuadLoading(false);
    }
  };

  const loadScadaEthRowsForSlot = async (slotNumber, cardNameOverride = null) => {
    if (!nodeData || !slotNumber) {
      setScadaEthRows({});
      setScadaEthLoading(false);
      return;
    }

    const slotKey = `slot${slotNumber}_info`;
    const cardTypeValueForSlot = slotData[slotKey];
    const cardNameForSlot = cardNameOverride || (cardTypeValueForSlot ? CARD_TYPE_MAP[cardTypeValueForSlot] : null);

    console.log('[SlotConfiguration][ScadaEth] load begin', {
      activeSlot,
      slotNumber,
      slotKey,
      cardTypeValueForSlot,
      cardNameForSlot,
    });

    if (cardNameForSlot !== 'ScadaEth') {
      setScadaEthRows({});
      setScadaEthLoading(false);
      return;
    }

    setScadaEthLoading(true);

    try {
      const nodeDetails = getNodeDetails(nodeData);

      await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ...nodeDetails,
          category: 'Slot_info',
          operations: [{ oidKey: 'Slot_no', value: slotNumber, type: 'integer' }],
        },
        { withCredentials: true }
      );

      const scadaRes = await axios.post(
        `${API_BASE_URL}/api/snmp/get-data`,
        {
          ...nodeDetails,
          category: 'Slot_info',
          oidKeys: [
            'ScadaE1P1Framing',
            'ScadaE1P1Speed',
            'ScadaE1P1CRC',
            'ScadaE1P1Clock',
            'ScadaE1P2Framing',
            'ScadaE1P2Speed',
            'ScadaE1P2CRC',
            'ScadaE1P2Clock',
            'ScadaE1DevPriority',
          ],
        },
        { withCredentials: true }
      );

      const scadaResults = scadaRes.data?.results || {};


console.log('[SlotConfiguration][ScadaEth] raw values received', {
  slotNumber,
  scadaResults,
});

      const nextRows = {
        port1Framing: scadaFramingMap[Number(scadaResults.ScadaE1P1Framing)],
        port1Speed: scadaSpeedToLabel(scadaResults.ScadaE1P1Speed),
        port1CRC: scadaCrcMap[Number(scadaResults.ScadaE1P1CRC)],
        port1Clock: scadaClockMap[Number(scadaResults.ScadaE1P1Clock)],
        port2Framing: scadaFramingMap[Number(scadaResults.ScadaE1P2Framing)],
        port2Speed: scadaSpeedToLabel(scadaResults.ScadaE1P2Speed),
        port2CRC: scadaCrcMap[Number(scadaResults.ScadaE1P2CRC)],
        port2Clock: scadaClockMap[Number(scadaResults.ScadaE1P2Clock)],
        devicePriority: String(scadaResults.ScadaE1DevPriority ?? ''),
      };

      setScadaEthRows(nextRows);
      console.log('[SlotConfiguration][ScadaEth] load complete', nextRows);
    } catch (err) {
      console.error(err);
      setError('Failed to load ScadaEth slot information');
    } finally {
      setScadaEthLoading(false);
    }
  };

  const loadEmInterfaceRowsForSlot = async (slotNumber, cardNameOverride = null) => {
    if (!nodeData || !slotNumber) {
      setEmInterfaceRows({});
      setEmInterfaceLoading(false);
      return;
    }

    const slotKey = `slot${slotNumber}_info`;
    const cardTypeValueForSlot = slotData[slotKey];
    const cardNameForSlot = cardNameOverride || (cardTypeValueForSlot ? CARD_TYPE_MAP[cardTypeValueForSlot] : null);

    console.log('[SlotConfiguration][EMInterface] load begin', {
      activeSlot,
      slotNumber,
      slotKey,
      cardTypeValueForSlot,
      cardNameForSlot,
    });

    if (cardNameForSlot !== 'EMInterface') {
      setEmInterfaceRows({});
      setEmInterfaceLoading(false);
      return;
    }

    setEmInterfaceLoading(true);

    try {
      const nodeDetails = getNodeDetails(nodeData);

      await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ...nodeDetails,
          category: 'Slot_info',
          operations: [{ oidKey: 'Slot_no', value: slotNumber, type: 'integer' }],
        },
        { withCredentials: true }
      );

      const nextRows = {};

      for (let portNo = 1; portNo <= 8; portNo++) {
        await axios.post(
          `${API_BASE_URL}/api/snmp/set`,
          {
            ...nodeDetails,
            category: 'Slot_info',
            operations: [{ oidKey: 'PortNo', value: portNo, type: 'integer' }],
          },
          { withCredentials: true }
        );

        const gainRes = await axios.post(
          `${API_BASE_URL}/api/snmp/get-data`,
          {
            ...nodeDetails,
            category: 'Slot_info',
            oidKeys: ['EnMInputGain', 'EnMOutputGain'],
          },
          { withCredentials: true }
        );

        const gainResults = gainRes.data?.results || {};
        nextRows[portNo] = {
          inGain: formatGain(gainResults.EnMInputGain, inputGainMap, '-13dB'),
          outGain: formatGain(gainResults.EnMOutputGain, outputGainMap, '-3dB'),
        };

        console.log('[SlotConfiguration][EMInterface] port loaded', {
          portNo,
          inputGain: gainResults.EnMInputGain,
          outputGain: gainResults.EnMOutputGain,
          mappedInputGain: nextRows[portNo].inGain,
          mappedOutputGain: nextRows[portNo].outGain,
        });
      }

      setEmInterfaceRows(nextRows);
      console.log('[SlotConfiguration][EMInterface] load complete', nextRows);
    } catch (err) {
      console.error(err);
      setError('Failed to load EMInterface slot information');
    } finally {
      setEmInterfaceLoading(false);
    }
  };

  const loadRS232RowsForSlot = async (slotNumber, cardNameOverride = null) => {
    if (!nodeData || !slotNumber) {
      setRs232Rows({});
      setRs232Loading(false);
      return;
    }

    const slotKey = `slot${slotNumber}_info`;
    const cardTypeValue = slotData[slotKey];
    const cardName = cardNameOverride || (cardTypeValue ? CARD_TYPE_MAP[cardTypeValue] : null);

    if (cardName !== 'RS232') {
      setRs232Rows({});
      setRs232Loading(false);
      return;
    }

    setRs232Loading(true);
    console.log(`[RS232] Loading config for slot ${slotNumber}`);

    try {
      const nodeDetails = getNodeDetails(nodeData);

      // Select the slot
      await axios.post(`${API_BASE_URL}/api/snmp/set`, {
        ...nodeDetails,
        category: 'Slot_info',
        operations: [{ oidKey: 'Slot_no', value: slotNumber, type: 'integer' }],
      }, { withCredentials: true });

      // Get RS232 parameters
      const rs232Res = await axios.post(`${API_BASE_URL}/api/snmp/get-data`, {
        ...nodeDetails,
        category: 'Slot_info',
        oidKeys: ['RS232Speed', 'RS232StartingTS', 'RS232E1ChannelNo'],
      }, { withCredentials: true });

      const results = rs232Res.data?.results || rs232Res.data?.data || {};

      const loadedData = {
        speed: scadaSpeedToLabel(results.RS232Speed),           // ← This was the missing part
        startingTS: String(results.RS232StartingTS || 1),
        e1Channel: String(results.RS232E1ChannelNo || 1),
      };

      setRs232Rows(loadedData);
      console.log('[RS232] Loaded successfully:', loadedData);
    } catch (err) {
      console.error('[RS232] Load failed:', err);
      toast.error('Failed to load RS232 configuration');
      setRs232Rows({});
    } finally {
      setRs232Loading(false);
    }
  };

  const loadRSTPRowsForSlot = async (slotNumber, cardNameOverride = null) => {
  if (!nodeData || !slotNumber) {
    setRstpRows({});
    setRstpLoading(false);
    return;
  }

  const slotKey = `slot${slotNumber}_info`;
  const cardTypeValue = slotData[slotKey];
  const cardName = cardNameOverride || (cardTypeValue ? CARD_TYPE_MAP[cardTypeValue] : null);

  if (cardName !== 'RSTP') {
    setRstpRows({});
    setRstpLoading(false);
    return;
  }

  setRstpLoading(true);
  console.log(`[RSTP] Loading config for slot ${slotNumber}`);

  try {
    const nodeDetails = getNodeDetails(nodeData);

    await axios.post(`${API_BASE_URL}/api/snmp/set`, {
      ...nodeDetails,
      category: 'Slot_info',
      operations: [{ oidKey: 'Slot_no', value: slotNumber, type: 'integer' }],
    }, { withCredentials: true });

    const rstpRes = await axios.post(`${API_BASE_URL}/api/snmp/get-data`, {
      ...nodeDetails,
      category: 'Slot_info',
      oidKeys: [
        'ETHSpeed',
        'ETHStartingTS',
        'ETHE1ChannelNo',
        'EthRSTPState',
        'EthP1Protection',
        'EthP2Protection',
        'EthP3Protection',
        'EthDevicePriority',
      ],
    }, { withCredentials: true });

  const results = rstpRes.data?.results || {};

  const loadedData = {
    ethSpeed: scadaSpeedToLabel(results.ETHSpeed),
    startingTS: String(results.ETHStartingTS ?? ''),
    e1Channel: String(results.ETHE1ChannelNo ?? ''),
    
    // FIXED: Proper conversion from string or number
      //     ethSpeed: scadaSpeedToLabel(results.ETHSpeed),
      // startingTS: String(results.ETHStartingTS ?? ''),
      // e1Channel: String(results.ETHE1ChannelNo ?? ''),
    rstpState: String(results.EthRSTPState) === '1' ? 'ENABLE' : 'DISABLE',
    port1Protection: String(results.EthP1Protection) === '1' ? 'ENABLE' : 'DISABLE',
    port2Protection: String(results.EthP2Protection) === '1' ? 'ENABLE' : 'DISABLE',
    port3Protection: String(results.EthP3Protection) === '1' ? 'ENABLE' : 'DISABLE',
    
    devicePriority: String(results.EthDevicePriority ?? '4096'),
  };

  setRstpRows(loadedData);
  console.log('[RSTP] Loaded successfully:', loadedData);
}catch (err) {
    console.error('[RSTP] Load failed:', err);
    toast.error('Failed to load RSTP configuration');
    setRstpRows({});
  } finally {
    setRstpLoading(false);
  }
  };

  // Current Selected Card
  const currentSlotKey = activeSlot ? `${activeSlot}_info` : null;
  const cardTypeValue = currentSlotKey ? slotData[currentSlotKey] : null;
  const cardTypeName = cardTypeValue ? CARD_TYPE_MAP[cardTypeValue] || 'NoCard' : null;

  // const currentCard = cardTypeName ? {
  //   name: cardTypeName,
  //   label: activeSlot ? `Slot ${activeSlot.replace('slot', '')}` : '',
  //   component: CardComponentMap[cardTypeName] || CardComponentMap['NoCard'],
  //   badge: palette.em.badge,
  //   badgeText: palette.em.badgeText,
  //   headingColor: '#1e2530',
  // } : null;

  const displayNameMap = {
  ScadaEth:       'Scada ETH Interface Card (2E1)',
  FXO4FXSPanel:   '4FXO 4FXS Interface Card',
  EM:             'E&M Interface Card ',
  EM4Quad:        '4E&M 4 Quad Interface Card ',
  V35:            'V.35 Interface Card ',
  RSTP:           'ETH Interface Card (RSTP)',
  FXO:            '10FXO Interface Card ',
  FXS:            '10FXS Interface Card ',
  EMInterface:    'E&M Interface Card',
  RS232:          'RS232 Interface Card ',
  NoCard:         'No Card Installed',
};

const currentCard = cardTypeName ? {
  name: cardTypeName,
  displayName: displayNameMap[cardTypeName] || cardTypeName,
  label: activeSlot ? `Slot ${activeSlot.replace('slot', '')}` : '',
  component: CardComponentMap[cardTypeName] || CardComponentMap['NoCard'],
  badge: palette.em.badge,
  badgeText: palette.em.badgeText,
  headingColor: '#1e2530',
} : null;



  const getSelectedSlotNumber = (slotId = activeSlot) => Number(normalizeSlotKey(slotId));

  const fetchSelectedSlotData = async (reloadModelData = false, slotId = activeSlot) => {
    const slotNumber = getSelectedSlotNumber(slotId);
    if (!nodeData || !slotNumber) {
      console.log('[SlotConfiguration] fetchSelectedSlotData skipped', {
        hasNodeData: !!nodeData,
        slotNumber,
        activeSlot: slotId,
      });
      return;
    }

    const nodeDetails = getNodeDetails(nodeData);
    const slotKey = `slot${slotNumber}_info`;

    console.log('[SlotConfiguration] fetchSelectedSlotData begin', {
      activeSlot: slotId,
      slotNumber,
      slotKey,
      nodeDetails,
    });

    const slotInfoRes = await axios.post(
      `${API_BASE_URL}/api/snmp/get-data`,
      {
        ...nodeDetails,
        category: 'timeslot_mapping',
        oidKeys: [slotKey],
      },
      { withCredentials: true }
    );

    const results = slotInfoRes.data?.results || slotInfoRes.data?.data || slotInfoRes.data || {};
    const value = results[slotKey];
    const normalizedValue = value ? parseInt(value, 10) : 15;

    setSlotData(prev => ({
      ...prev,
      [slotKey]: normalizedValue,
    }));

    console.log('[SlotConfiguration] fetchSelectedSlotData slot updated', {
      slotKey,
      rawValue: value,
      normalizedValue,
    });

if (reloadModelData) {
  const cardName = CARD_TYPE_MAP[normalizedValue];
  
  if (cardName === 'EM4Quad') {
    await loadEm4QuadRowsForSlot(slotNumber, 'EM4Quad');
  } else if (cardName === 'ScadaEth') {
    await loadScadaEthRowsForSlot(slotNumber, 'ScadaEth');
  } else if (cardName === 'EMInterface') {
    await loadEmInterfaceRowsForSlot(slotNumber, 'EMInterface');
  } else if (cardName === 'RS232') {
    await loadRS232RowsForSlot(slotNumber, 'RS232');
  } else if (cardName === 'RSTP') {
    await loadRSTPRowsForSlot(slotNumber, 'RSTP');     // ← Added
  }
}

    return normalizedValue;
  };

  // const handleSave = async (rowsToSave = em4QuadRows) => {
  //   const slotNumber = getSelectedSlotNumber();
  //   if (!nodeData || !slotNumber || cardTypeName !== 'EM4Quad') return;
   
  //   setEm4QuadLoading(true);

  //   try {
  //     const nodeDetails = getNodeDetails(nodeData);

  //     // Set Slot
  //     await axios.post(
  //       `${API_BASE_URL}/api/snmp/set`,
  //       {
  //         ...nodeDetails,
  //         category: 'Slot_info',
  //         operations: [{ oidKey: 'Slot_no', value: slotNumber, type: 'integer' }],
  //       },
  //       { withCredentials: true }
  //     );

  //     for (let portNo = 1; portNo <= 4; portNo++) {
  //       const rowData = rowsToSave?.[portNo] || {};

  //       const inputRaw = gainLabelToRawValue(rowData.inGain || '-13dB', inputGainMap);
  //       const outputRaw = gainLabelToRawValue(rowData.outGain || '-3dB', outputGainMap);

  //       await axios.post(
  //         `${API_BASE_URL}/api/snmp/set`,
  //         {
  //           ...nodeDetails,
  //           category: 'Slot_info',
  //           operations: [
  //             { oidKey: 'PortNo', value: portNo, type: 'integer' },
  //             { oidKey: 'EnMInputGain', value: inputRaw ?? 0, type: 'integer' },
  //             { oidKey: 'EnMOutputGain', value: outputRaw ?? 0, type: 'integer' },
  //             //{ oidKey: 'EnMQuadStatus', value: quadStatusToRaw(rowData.quadStatus), type: 'integer' },
  //             { oidKey: 'EnMQuadMode', value: modemModeToRaw(rowData.modemMode), type: 'integer' },
  //             // EnMRunningMedia is readonly → no need to send
  //           ],
  //         },
  //         { withCredentials: true }
  //       );
  //     }

  //     toast.success('EM4Quad configuration saved successfully');
  //     await fetchSelectedSlotData(true, activeSlot); // Refresh data
  //   } catch (err) {
  //     console.error(err);
  //     toast.error('Failed to save EM4Quad configuration');
  //   } finally {
  //     setEm4QuadLoading(false);
  //   }
  // };

const handleSave = async ({
  rows,
  modemMode
}) => {
  const slotNumber = getSelectedSlotNumber();

  if (!nodeData || !slotNumber || cardTypeName !== 'EM4Quad') return;

  if (!modemMode || modemMode === '-Select-') {
    toast.error('Please select Master or Slave');
    return;
  }

  setEm4QuadLoading(true);

  try {
    const nodeDetails = getNodeDetails(nodeData);

    // 1. Set Slot Number
    await axios.post(
      `${API_BASE_URL}/api/snmp/set`,
      {
        ...nodeDetails,
        category: 'Slot_info',
        operations: [
          {
            oidKey: 'Slot_no',
            value: slotNumber,
            type: 'integer'
          }
        ],
      },
      { withCredentials: true }
    );

    // 2. Configure individual port gains
    for (let portNo = 1; portNo <= 4; portNo++) {

      const rowData = rows?.[portNo] || {};

      const inputRaw = gainLabelToRawValue(
        rowData.inGain || '-13dB',
        inputGainMap
      );

      const outputRaw = gainLabelToRawValue(
        rowData.outGain || '-3dB',
        outputGainMap
      );

      await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ...nodeDetails,
          category: 'Slot_info',
          operations: [
            { oidKey: 'PortNo', value: portNo, type: 'integer' },
            { oidKey: 'EnMInputGain', value: inputRaw ?? 0, type: 'integer' },
            { oidKey: 'EnMOutputGain', value: outputRaw ?? 0, type: 'integer' },
          ],
        },
        { withCredentials: true }
      );
    }

    // 3. Configure Modem Mode separately (single OID)
    await axios.post(
      `${API_BASE_URL}/api/snmp/set`,
      {
        ...nodeDetails,
        category: 'Slot_info',
        operations: [
          {
            oidKey: 'EnMQuadMode',
            value: modemModeToRaw(modemMode),
            type: 'integer'
          }
        ],
      },
      { withCredentials: true }
    );

    toast.success('EM4Quad configuration saved successfully');

    await fetchSelectedSlotData(true, activeSlot);

  } catch (err) {
    console.error(err);
    toast.error('Failed to save EM4Quad configuration');
  } finally {
    setEm4QuadLoading(false);
  }
};

  const handleSaveScadaEth = async (configToSave = scadaEthRows) => {
    const slotNumber = getSelectedSlotNumber();
    if (!nodeData || !slotNumber || cardTypeName !== 'ScadaEth' || !configToSave) {
      console.log('[SlotConfiguration][ScadaEth] save skipped', {
        hasNodeData: !!nodeData,
        slotNumber,
        cardTypeName,
        configToSave,
      });
      return;
    }

    const savePayload = {
      ScadaE1P1Framing: scadaLabelToRawValue(configToSave.port1Framing, scadaFramingMap),
      ScadaE1P1Speed: scadaSpeedLabelToRaw(configToSave.port1Speed),
      ScadaE1P1CRC: scadaLabelToRawValue(configToSave.port1CRC, scadaCrcMap),
      ScadaE1P1Clock: scadaLabelToRawValue(configToSave.port1Clock, scadaClockMap),
      ScadaE1P2Framing: scadaLabelToRawValue(configToSave.port2Framing, scadaFramingMap),
      ScadaE1P2Speed: scadaSpeedLabelToRaw(configToSave.port2Speed),
      ScadaE1P2CRC: scadaLabelToRawValue(configToSave.port2CRC, scadaCrcMap),
      ScadaE1P2Clock: scadaLabelToRawValue(configToSave.port2Clock, scadaClockMap),
      ScadaE1DevPriority: Number(configToSave.devicePriority),
    };

    console.log('[SlotConfiguration][ScadaEth] save begin', {
      activeSlot,
      slotNumber,
      cardTypeName,
      uiValues: configToSave,
      snmpValues: savePayload,
    });

    setScadaEthLoading(true);
    try {
      const nodeDetails = getNodeDetails(nodeData);

      await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ...nodeDetails,
          category: 'Slot_info',
          operations: [{ oidKey: 'Slot_no', value: slotNumber, type: 'integer' }],
        },
        { withCredentials: true }
      );

      await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ...nodeDetails,
          category: 'Slot_info',
          operations: [
              { oidKey: 'ScadaE1P1Framing', value: savePayload.ScadaE1P1Framing, type: 'integer' },
              { oidKey: 'ScadaE1P1Speed', value: savePayload.ScadaE1P1Speed, type: 'integer' },
              { oidKey: 'ScadaE1P1CRC', value: savePayload.ScadaE1P1CRC, type: 'integer' },
              { oidKey: 'ScadaE1P1Clock', value: savePayload.ScadaE1P1Clock, type: 'integer' },
              { oidKey: 'ScadaE1P2Framing', value: savePayload.ScadaE1P2Framing, type: 'integer' },
              { oidKey: 'ScadaE1P2Speed', value: savePayload.ScadaE1P2Speed, type: 'integer' },
              { oidKey: 'ScadaE1P2CRC', value: savePayload.ScadaE1P2CRC, type: 'integer' },
              { oidKey: 'ScadaE1P2Clock', value: savePayload.ScadaE1P2Clock, type: 'integer' },
              { oidKey: 'ScadaE1DevPriority', value: savePayload.ScadaE1DevPriority, type: 'integer' },
              { oidKey: 'ScadaE1ApplyChanges', value: 1, type: 'integer' },
          ],
        },
        { withCredentials: true }
      );


// await axios.post(
//   `${API_BASE_URL}/api/snmp/set`,
//   {
//     ...nodeDetails,
//     category: 'Slot_info',
//     operations: [
//       { oidKey: 'ScadaE1P1Framing', value: savePayload.ScadaE1P1Framing, type: 'integer' },
//       { oidKey: 'ScadaE1P1Speed', value: savePayload.ScadaE1P1Speed, type: 'integer' },
//       { oidKey: 'ScadaE1P1CRC', value: savePayload.ScadaE1P1CRC, type: 'integer' },
//       { oidKey: 'ScadaE1P1Clock', value: savePayload.ScadaE1P1Clock, type: 'integer' },
//       { oidKey: 'ScadaE1P2Framing', value: savePayload.ScadaE1P2Framing, type: 'integer' },
//     ],
//   },
//   { withCredentials: true }
// );

// // wait 500ms
// await new Promise(resolve => setTimeout(resolve, 500));

// await axios.post(
//   `${API_BASE_URL}/api/snmp/set`,
//   {
//     ...nodeDetails,
//     category: 'Slot_info',
//     operations: [
//       // { oidKey: 'ScadaE1P2Speed', value: savePayload.ScadaE1P2Speed, type: 'integer' },
//       { oidKey: 'ScadaE1P2CRC', value: savePayload.ScadaE1P2CRC, type: 'integer' },
//       { oidKey: 'ScadaE1P2Clock', value: savePayload.ScadaE1P2Clock, type: 'integer' },
//       { oidKey: 'ScadaE1DevPriority', value: savePayload.ScadaE1DevPriority, type: 'integer' },
//     ],
//   },
//   { withCredentials: true }
// );


      console.log('[SlotConfiguration][ScadaEth] save done, reloading selected slot');
      await fetchSelectedSlotData(true, activeSlot);
      toast.success('ScadaEth configuration saved');
    } catch (err) {
      console.error(err);
      toast.error('Failed to save ScadaEth configuration');
    } finally {
      setScadaEthLoading(false);
    }
  };

  const handleSaveEmInterface = async (rowsToSave = emInterfaceRows) => {
    const slotNumber = getSelectedSlotNumber();
    if (!nodeData || !slotNumber || cardTypeName !== 'EMInterface') {
      console.log('[SlotConfiguration][EMInterface] save skipped', {
        hasNodeData: !!nodeData,
        slotNumber,
        cardTypeName,
      });
      return;
    }

    console.log('[SlotConfiguration][EMInterface] save begin', {
      activeSlot,
      slotNumber,
      cardTypeName,
      rows: rowsToSave,
    });
    setEmInterfaceLoading(true);
    try {
      const nodeDetails = getNodeDetails(nodeData);

      await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ...nodeDetails,
          category: 'Slot_info',
          operations: [{ oidKey: 'Slot_no', value: slotNumber, type: 'integer' }],
        },
        { withCredentials: true }
      );

      for (let portNo = 1; portNo <= 8; portNo++) {
        const rowData = rowsToSave?.[portNo] || {};
        const inputRaw = gainLabelToRawValue(rowData.inGain || '-13dB', inputGainMap);
        const outputRaw = gainLabelToRawValue(rowData.outGain || '-3dB', outputGainMap);

        console.log('[SlotConfiguration][EMInterface] save port payload', {
          portNo,
          rowData,
          inputRaw,
          outputRaw,
        });

        await axios.post(
          `${API_BASE_URL}/api/snmp/set`,
          {
            ...nodeDetails,
            category: 'Slot_info',
            operations: [
              { oidKey: 'PortNo', value: portNo, type: 'integer' },
              { oidKey: 'EnMInputGain', value: inputRaw ?? 0, type: 'integer' },
              { oidKey: 'EnMOutputGain', value: outputRaw ?? 0, type: 'integer' },
            ],
          },
          { withCredentials: true }
        );
      }

      console.log('[SlotConfiguration][EMInterface] save done, reloading selected slot');
      await fetchSelectedSlotData(true, activeSlot);
      toast.success('EMInterface configuration saved');
    } catch (err) {
      console.error(err);
      toast.error('Failed to save EMInterface configuration');
    } finally {
      setEmInterfaceLoading(false);
    }
  };

  const handleRefresh = async () => {
    try {
      console.log('[SlotConfiguration] manual refresh begin', {
        activeSlot,
        slotNumber: getSelectedSlotNumber(),
        cardTypeName,
      });
      
      await fetchSelectedSlotData(true, activeSlot);
      toast.success('Configuration refreshed');
    } catch (err) {
      console.error(err);
      toast.error('Failed to refresh selected slot');
    }
  };

  const handleSaveRSTP = async (configToSave) => {
    const slotNumber = getSelectedSlotNumber();
    
    if (!nodeData || !slotNumber || cardTypeName !== 'RSTP' || !configToSave) return;
    
    // Prevent save if still loading
    if (rstpLoading) {
      toast.warning("Please wait, configuration is loading...");
      return;
    }

    setRstpLoading(true);

    try {
      const nodeDetails = getNodeDetails(nodeData);

      // Set Slot
      await axios.post(`${API_BASE_URL}/api/snmp/set`, {
        ...nodeDetails,
        category: 'Slot_info',
        operations: [{ oidKey: 'Slot_no', value: slotNumber, type: 'integer' }],
      }, { withCredentials: true });

      // Save RSTP Config
      await axios.post(`${API_BASE_URL}/api/snmp/set`, {
        ...nodeDetails,
        category: 'Slot_info',
        operations: [
          // { oidKey: 'ETHSpeed', value: scadaSpeedLabelToRaw(configToSave.ethSpeed) ?? 0, type: 'integer' },
          // { oidKey: 'ETHStartingTS', value: Number(configToSave.startingTS) || 0, type: 'integer' },
          // { oidKey: 'ETHE1ChannelNo', value: Number(configToSave.e1Channel) || 0, type: 'integer' },
          { oidKey: 'EthRSTPState', value: configToSave.rstpState === 'ENABLE' ? 1 : 2, type: 'integer' },
          { oidKey: 'EthP1Protection', value: configToSave.port1Protection === 'ENABLE' ? 1 : 2, type: 'integer' },
          { oidKey: 'EthP2Protection', value: configToSave.port2Protection === 'ENABLE' ? 1 : 2, type: 'integer' },
          { oidKey: 'EthP3Protection', value: configToSave.port3Protection === 'ENABLE' ? 1 : 2, type: 'integer' },
          { oidKey: 'EthDevicePriority', value: Number(configToSave.devicePriority) || 4096, type: 'integer' },
          { oidKey: 'EthApplyConfChanges', value: 1, type: 'integer' },        
        ],
      }, { withCredentials: true });

      toast.success('RSTP configuration saved successfully');
      await fetchSelectedSlotData(true, activeSlot);
    } catch (err) {
      console.error(err);
      toast.error('Failed to save RSTP configuration');
    } finally {
      setRstpLoading(false);
    }
  };

  // Loading Screen
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin h-12 w-12 border-b-2 border-blue-600 rounded-full" />
      </div>
    );
  }

  // Error Screen
  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-md mx-auto bg-white p-8 rounded-lg shadow text-center">
          <h2 className="text-red-600 text-xl mb-4">Error</h2>
          <p className="mb-6">{error}</p>
          <button 
            onClick={handleRefresh}
            className="bg-green-600 hover:bg-green-700 text-white px-6 py-2.5 rounded"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const CurrentCardComponent = currentCard ? currentCard.component : null;
    return (
      <div style={{
        minHeight: '100vh',
        background: '#eef1f5',
        fontFamily: "'Segoe UI', system-ui, sans-serif",
        padding: '40px 20px',
        boxSizing: 'border-box',
      }}>
        <div style={{
          maxWidth: '980px',
          margin: '0 auto',
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 10px 30px rgba(15,23,42,0.06), 0 2px 8px rgba(15,23,42,0.04)',
          overflow: 'hidden',
        }}>

          {/* Header */}
          <div style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '20px',
            padding: '26px 36px',
            borderBottom: '1px solid #eef0f3',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div style={{
                width: '40px', height: '40px', borderRadius: '10px',
                background: '#039696',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="3" width="20" height="14" rx="2" />
                  <line x1="8" y1="21" x2="16" y2="21" />
                  <line x1="12" y1="17" x2="12" y2="21" />
                </svg>
              </div>
              <div>
                <div style={{ fontSize: '11px', fontWeight: '700', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#039696' }}>
                  Card Slot Management
                </div>
                <h1 style={{ margin: 0, fontSize: '21px', fontWeight: '700', color: '#0f172a' }}>
                  Slot Configuration — {nodeData?.name || 'Unknown'}
                </h1>
                <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                  IP: {nodeData?.ip_address || nodeData?.ip || 'N/A'}
                </p>
              </div>
            </div>

          </div>

          {/* Body */}
          <div style={{ padding: '32px 36px 40px' }}>
            <div style={{ marginBottom: '28px' }}>
              <label style={{ display: 'block', marginBottom: '8px', fontSize: '12px', fontWeight: '700', letterSpacing: '0.05em', textTransform: 'uppercase', color: '#64748b' }}>
                Select Slot
              </label>

  <SlotSelect
    value={activeSlot}
    onChange={async (slotId) => {
      setActiveSlot(slotId);
      
      // Reset all states
      setEm4QuadRows({});
      setScadaEthRows({});
      setEmInterfaceRows({});
      setRs232Rows({});
      
      setEm4QuadLoading(false);
      setScadaEthLoading(false);
      setEmInterfaceLoading(false);
      setRs232Loading(false);

      if (slotId) {
        const slotNumber = Number(normalizeSlotKey(slotId));
        const cachedType = slotData[`slot${slotNumber}_info`];
        const cachedCard = CARD_TYPE_MAP[cachedType];

        // Set correct loading
        if (cachedCard === 'ScadaEth') setScadaEthLoading(true);
        else if (cachedCard === 'EM4Quad') setEm4QuadLoading(true);
        else if (cachedCard === 'EMInterface') setEmInterfaceLoading(true);
        else if (cachedCard === 'RS232') setRs232Loading(true);
  else if (cachedCard === 'RSTP') setRstpLoading(true);   // ← Add this


        const normalizedValue = await fetchSelectedSlotData(false, slotId);

        // Load detailed config based on card type
        if (normalizedValue) {
          const cardName = CARD_TYPE_MAP[normalizedValue];
          if (cardName === 'EM4Quad') {
            await loadEm4QuadRowsForSlot(slotNumber);
          } else if (cardName === 'ScadaEth') {
            await loadScadaEthRowsForSlot(slotNumber);
          } else if (cardName === 'EMInterface') {
            await loadEmInterfaceRowsForSlot(slotNumber);
          }else if (cardName === 'RS232') {
    await loadRS232RowsForSlot(slotNumber);
  } else if (cardName === 'RSTP') {
    await loadRSTPRowsForSlot(slotNumber);
  }
        }
      }
    }}
  >
                <option value="">Select a slot</option>
                {['slot1','slot2','slot3','slot4','slot5','slot6','slot7','slot8'].map(slotId => {
                  const num = slotId.replace('slot','');
                  const typeVal = slotData[`slot${num}_info`];
                  const cardName = typeVal ? (CARD_TYPE_MAP[typeVal] || `Unknown (${typeVal})`) : 'Loading...';

                  return (
                    <option key={slotId} value={slotId}>
                      Slot {num} 
                    </option>
                  );
                })}
              </SlotSelect>
            </div>

            {currentCard && activeSlot ? (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', marginBottom: '18px' }}>
                  <h2 style={{ margin: 0, fontSize: '16px', fontWeight: '700', color: currentCard.headingColor }}>
                    {currentCard.displayName} Configuration
                  </h2>
                  <SectionBadge
                    bg={currentCard.badge}
                    text={currentCard.badgeText}
                    label={currentCard.label}
                  />
                </div>
                <CurrentCardComponent
  fetchedRows={
    cardTypeName === 'EM4Quad'
      ? em4QuadRows
      : cardTypeName === 'ScadaEth'
      ? scadaEthRows
      : cardTypeName === 'EMInterface'
      ? emInterfaceRows
      : cardTypeName === 'RS232'
      ? rs232Rows :
    cardTypeName === 'RSTP' ? rstpRows :      // ← Added
    null}
  loading={
    cardTypeName === 'EM4Quad'
      ? em4QuadLoading
      : cardTypeName === 'ScadaEth'
      ? scadaEthLoading
      : cardTypeName === 'EMInterface'
      ? emInterfaceLoading
      : cardTypeName === 'RS232'
      ? rs232Loading
      : cardTypeName === 'RSTP'
      ? rstpLoading :
    cardTypeName === 'RSTP' ? rstpLoading :   // ← Added
    false} 
  onRefresh={
    cardTypeName === 'EM4Quad' ||
    cardTypeName === 'ScadaEth' ||
    cardTypeName === 'EMInterface' ||
    cardTypeName === 'RS232' ||
    cardTypeName === 'RSTP'      // ← Add this line
      ? handleRefresh
      : undefined
  }
  onSave={
    cardTypeName === 'EM4Quad'
      ? handleSave
      : cardTypeName === 'ScadaEth'
      ? handleSaveScadaEth
      : cardTypeName === 'EMInterface'
      ? handleSaveEmInterface
      : cardTypeName === 'RSTP'
      ? handleSaveRSTP
      : undefined
  }
                />
              </div>
            ) : (
              <div style={{
                border: '1px dashed #d1d5db',
                borderRadius: '12px',
                padding: '80px 20px',
                textAlign: 'center',
                color: '#64748b'
              }}>
                Select a slot to view and edit its configuration
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

export default TansyLiteSlotConfiguration;
