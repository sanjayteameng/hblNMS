import React, { useState, useEffect, useMemo, useRef } from 'react';
import io from 'socket.io-client';
import { API_BASE_URL } from '../config';
import { Minus, ChevronUp, ChevronDown, X, AlertTriangle, CheckCircle } from 'lucide-react';
import axios from 'axios';
import { FixedSizeList as List } from 'react-window';

const LIMIT = 1000;
const ROW_HEIGHT = 24;
const PX_PER_PERCENT = 8; // narrower than this, the table scrolls sideways

// Widths are percentages (total 100).
// Same order and headings as the WPF DataGrid. "\n" gives a two-line header.
const COLUMNS = [
  { key: 's_no', label: 'S No', width: 3.9 },
  { key: 'station_name', label: 'Station Name', width: 9.7 },
  { key: 'device_type', label: 'Device Type\n(5022/5040/5080)', width: 8.4 },
  { key: 'port_no', label: 'Port (# 1-8)', width: 7.8 },
  { key: 'port_status', label: 'Port Status\n(Up/Down)', width: 6.5 },
  { key: 'connected_to', label: 'Connected to', width: 10.4 },
  { key: 'nw_ring', label: 'NW Ring', width: 7.8 },
  { key: 'ip_address', label: 'IP Address', width: 9.1 },
  { key: 'alarm_generated_time', label: 'Alarm Generated Time\n(YYYY-MM-DD HH:MM:SS)', width: 14.3 },
  { key: 'alarm_closed_time', label: 'Alarm Closed Time\n(YYYY-MM-DD HH:MM:SS)', width: 14.3 },
  { key: 'duration', label: 'Alarm Duration\n(D:H:M:S)', width: 7.8 },
];

// ---------- helpers ----------
const pick = (...values) => values.find((v) => v !== undefined && v !== null && v !== '');

const toMs = (value) => {
  const ms = value ? new Date(value).getTime() : NaN;
  return Number.isNaN(ms) ? null : ms;
};

// Preserve the database's timezone-free timestamp text instead of converting
// it through UTC in the browser.
const formatTime = (value, ms) => {
  if (typeof value === 'string') {
    const timestamp = value.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/);
    if (timestamp) return `${timestamp[1]} ${timestamp[2]}`;
  }
  if (ms === null) return null;
  const date = new Date(ms);
  const pad = (part) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

// Accepts either the API's field names or the WPF binding names
const normalize = (a) => {
  const generatedValue = pick(a.alarm_generated_time, a.timestamp);
  const closedValue = a.alarm_closed_time;
  const generatedMs = toMs(generatedValue);
  const closedMs = toMs(closedValue);
  const latestMs = generatedMs === null
    ? closedMs
    : closedMs === null
      ? generatedMs
      : Math.max(generatedMs, closedMs);
  return {
    id: a.id,
    s_no: pick(a.S_No, a.s_no, a.SNo),
    station_name: pick(a.Station_Name, a.station_name, a.node_name),
    device_type: pick(a.Device_type, a.device_type, a.model),
    port_no: pick(a.Port_No, a.port_no, a.port),
    port_status: pick(a.Port_Status, a.port_status),
    connected_to: pick(a.To_STN_Location, a.to_stn_location, a.connected_to),
    nw_ring: pick(a.NW_Ring, a.nw_ring),
    ip_address: pick(a.IP_Address, a.ip_address),
    alarm_generated_time: formatTime(generatedValue, generatedMs),
    alarm_closed_time: formatTime(closedValue, closedMs),
    server_duration: pick(a.alarm_duration_time, a.time_duration, a.alarm_duration, a.Alarm_Duration),
    generatedMs,
    closedMs,
    latestMs,
  };
};

// The stored value is seconds; display that value without ticking a timer.
const getDuration = (alarm) => {
  if (alarm.server_duration === undefined || alarm.server_duration === null || alarm.server_duration === '') return 'N/A';
  if (String(alarm.server_duration).toUpperCase() === 'N/A') return 'N/A';
  const total = Math.max(0, Math.floor(Number(alarm.server_duration)));
  if (!Number.isFinite(total)) return alarm.server_duration;
  const parts = [
    Math.floor(total / 86400),
    Math.floor(total / 3600) % 24,
    Math.floor(total / 60) % 60,
    total % 60,
  ];
  return parts.map((n) => String(n).padStart(2, '0')).join(':');
};

const prepare = (rows) =>
  rows
    .map(normalize)
    .filter((a, i, self) => self.findIndex((b) => b.id === a.id) === i)
    .sort((a, b) => (b.latestMs ?? 0) - (a.latestMs ?? 0))
    .slice(0, LIMIT);

const StatusBadge = ({ status }) => {
  const s = String(status || '').toLowerCase();
  const isDown = ['down', 'off', 'fail'].includes(s);
  const isUp = ['up', 'on', 'alive'].includes(s);
  const color = isDown ? 'bg-red-100 text-red-600' : isUp ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-600';

  return (
    <span className={`inline-flex items-center px-1.5 rounded-full text-xs font-medium ${color}`}>
      {isDown && <AlertTriangle size={12} />}
      {isUp && <CheckCircle size={12} />}
      <span className="ml-0.5">{status || 'N/A'}</span>
    </span>
  );
};

// Column width as a share of the table
const toShare = (width, total) => `${(width / total) * 100}%`;

// Defined outside the panel so rows are not remounted on every update
const Row = ({ index, style, data }) => {
  const alarm = data.rows[index];

  const renderCell = (key) => {
    if (key === 's_no') return alarm.s_no ?? index + 1;
    if (key === 'port_status') return <StatusBadge status={alarm.port_status} />;
    if (key === 'duration') return getDuration(alarm);
    if (key === 'alarm_closed_time') {
      const isDown = String(alarm.port_status ?? '').trim().toLowerCase() === 'down';
      if (isDown && (alarm.alarm_closed_time === null || alarm.alarm_closed_time === undefined || alarm.alarm_closed_time === '')) {
        return (
          <span
            className="inline-block whitespace-nowrap rounded bg-amber-100 px-1.5 text-[12px] font-medium text-amber-800"
            title="This DOWN alarm is still open"
          >
            Awaiting recovery
          </span>
        );
      }
      return alarm.alarm_closed_time ?? '';
    }
    return alarm[key] ?? 'N/A';
  };

  return (
    <div style={style} className="flex border-b border-gray-200 hover:bg-gray-50 text-xs">
      {COLUMNS.map(({ key }) => (
        <div
          key={key}
          className={`${key === 'alarm_closed_time' ? 'px-1' : 'px-3'} py-0.5 truncate border-r border-gray-200 shrink-0`}
          style={{ width: toShare(data.widths[key], data.total) }}
        >
          {renderCell(key)}
        </div>
      ))}
    </div>
  );
};

const BottomPanel = ({ onClose, onMinimize, onMaximize, isMaximized, panelHeight }) => {
  const [alarms, setAlarms] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [sortConfig, setSortConfig] = useState({ key: 'alarm_generated_time', direction: 'desc' });
  const [widths, setWidths] = useState(() => Object.fromEntries(COLUMNS.map((c) => [c.key, c.width])));
  const [resizing, setResizing] = useState(null);
  const resizeRef = useRef({ startX: 0, startWidth: 0 });
  const alarmFetchVersionRef = useRef(0);

  const total = Object.values(widths).reduce((sum, w) => sum + w, 0);
  const tableRef = useRef(null);

  // ---------- sort (also applies to newly arriving alarms) ----------
  const sortData = (key) =>
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));

  const rows = useMemo(() => {
    const { key, direction } = sortConfig;
    const value = (a) => {
      if (key === 'alarm_generated_time') return a.latestMs ?? 0;
      if (key === 'alarm_closed_time') return a.closedMs ?? 0;
      if (key === 'duration') return a.server_duration ?? '';
      return a[key] ?? '';
    };
    const sign = direction === 'asc' ? 1 : -1;
    return [...alarms].sort(
      (a, b) => sign * String(value(a)).localeCompare(String(value(b)), undefined, { numeric: true })
    );
  }, [alarms, sortConfig]);

  // ---------- column resize ----------
  const startResizing = (e, key) => {
    e.preventDefault();
    e.stopPropagation();
    resizeRef.current = {
      startX: e.clientX,
      startWidth: widths[key],
      pxPerPercent: tableRef.current.offsetWidth / total,
    };
    setResizing(key);
  };

  useEffect(() => {
    if (!resizing) return undefined;
    const handleMouseMove = (e) => {
      const { startX, startWidth, pxPerPercent } = resizeRef.current;
      const newWidth = startWidth + (e.clientX - startX) / pxPerPercent;
      setWidths((prev) => ({ ...prev, [resizing]: Math.max(60 / pxPerPercent, newWidth) }));
    };
    const handleMouseUp = () => setResizing(null);
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [resizing]);

  // ---------- socket + initial fetch ----------
  useEffect(() => {
    const socket = io(API_BASE_URL, { withCredentials: true });
    let active = true;
    const fetchAlarms = async () => {
      const fetchVersion = ++alarmFetchVersionRef.current;
      try {
        const { data } = await axios.get(`${API_BASE_URL}/api/alarms/ethernet`, {
          params: { limit: LIMIT },
          withCredentials: true,
        });
        if (!active || fetchVersion !== alarmFetchVersionRef.current) return;
        setAlarms(prepare(data.alarms || []));
        setTotalCount(Number(data.total ?? data.alarms?.length ?? 0));
      } catch (err) {
        if (active && fetchVersion === alarmFetchVersionRef.current) console.error(err);
      } finally {
        if (active && fetchVersion === alarmFetchVersionRef.current) setIsLoading(false);
      }
    };
    const onNewAlarm = ({ category, alarm }) => {
      if (String(category || alarm?.category || '').toLowerCase() === 'ethernet') {
        fetchAlarms();
      }
    };
    socket.on('newAlarm', onNewAlarm);
    fetchAlarms();

    return () => {
      active = false;
      socket.off('newAlarm', onNewAlarm);
      socket.disconnect();
    };
  }, []);

  const toolButton = 'w-6 h-6 flex items-center justify-center text-gray-600 rounded';
  // toolbar + two-line column header + footer
  const listHeight = Math.max(100, parseInt(panelHeight, 10) - 110);

  // ---------- render ----------
  return (
    <div className="relative bg-white text-black flex flex-col h-full">
      <div className="absolute top-1 right-1 flex items-center space-x-1 z-20">
        <span
          className="inline-flex items-center px-1.5 rounded-full text-xs font-medium text-cyan-900 animate-pulse cursor-help"
          title="Latest 1000 real-time Ethernet alarms for today"
        >
          Realtime Ethernet Alarm Monitor
        </span>
        <button onClick={onMinimize} className={`${toolButton} hover:bg-orange-400`} title="Minimize">
          <Minus size={12} />
        </button>
        <button onClick={onMaximize} className={`${toolButton} hover:bg-green-400`} title={isMaximized ? 'Restore' : 'Maximize'}>
          {isMaximized ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
        </button>
        <button onClick={onClose} className={`${toolButton} hover:bg-red-400`} title="Close">
          <X size={12} />
        </button>
      </div>

      <div className="bg-gray-200 border-b border-gray-300 px-3 py-1.5 text-xs font-medium flex items-center">
        Alarms
        {totalCount > 0 && (
          <span className="ml-2 px-1.5 py-0.5 bg-gray-700 text-white rounded-full text-[10px]">{totalCount}</span>
        )}
      </div>

      <div className="flex-grow flex flex-col p-1 overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center py-6 text-sm text-gray-600">Loading alarms…</div>
        ) : rows.length === 0 ? (
          <div className="flex justify-center py-6 text-sm font-bold text-gray-600 animate-pulse">
            ------- No Ethernet alarms today -------
          </div>
        ) : (
          <div className="flex-grow overflow-x-auto overflow-y-hidden">
            <div ref={tableRef} style={{ width: `${total}%`, minWidth: total * PX_PER_PERCENT }}>
              <div className="flex items-center bg-gray-800 text-white font-semibold text-xs">
                {COLUMNS.map(({ key, label }) => (
                  <div
                    key={key}
                    className="flex items-center justify-center px-3 py-1 cursor-pointer border-r border-gray-600 relative select-none shrink-0 text-center whitespace-pre-line"
                    style={{ width: toShare(widths[key], total) }}
                    onClick={() => sortData(key)}
                  >
                    {label}
                    {sortConfig.key === key && (sortConfig.direction === 'asc' ? ' ↑' : ' ↓')}
                    <div
                      className="absolute right-0 top-0 h-full w-1.5 cursor-ew-resize bg-gray-500 hover:bg-gray-300"
                      onMouseDown={(e) => startResizing(e, key)}
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                ))}
              </div>
              <List
                height={listHeight}
                itemCount={rows.length}
                itemSize={ROW_HEIGHT}
                itemData={{ rows, widths, total }}
                width="100%"
              >
                {Row}
              </List>
            </div>
          </div>
        )}
        {!isLoading && rows.length > 0 && (
          <div className="py-1 text-center text-xs text-gray-600 italic">
            For filtering more traps, refer to the{' '}
            <a href="/Alarms" className="text-blue-600 hover:underline">Alarms</a>{' '}
            page
          </div>
        )}
      </div>
    </div>
  );
};

export default BottomPanel;

// import React, { useState, useEffect, useRef } from 'react';
// import io from 'socket.io-client';
// import { API_BASE_URL } from '../config';
// import { Minus, ChevronUp, ChevronDown, X, AlertTriangle, CheckCircle } from 'lucide-react';
// import axios from 'axios';
// import _ from 'lodash';
// import { FixedSizeList as List } from 'react-window';

// const LIMIT = 1000;

// const BottomPanel = ({ onClose, onMinimize, onMaximize, isMaximized, panelHeight }) => {
//   const [alarms, setAlarms] = useState([]);
//   const [totalCount, setTotalCount] = useState(0);
//   const [isLoading, setIsLoading] = useState(true);
//   const [sortConfig, setSortConfig] = useState({ key: 'timestamp', direction: 'desc' });
//   const [columnWidths, setColumnWidths] = useState({
//     node_name: '15%',
//     model: '15%',
//    // nw_ring: '15%',
//     ip_address: '12%',
//     category: '15%',
//     port: '10%',
//     port_status: '15%',
//     alarm_generated_time: '18%',
//   });

          
//   const [isResizing, setIsResizing] = useState(null);

//   const socketRef = useRef(null);
//   const resizeRef = useRef({ column: null, startX: 0, startWidth: 0 });

//   // ---------- helpers ----------
//   const getStatusStyle = (status) => {
//     const s = (status || '').toLowerCase();
//     if (['down', 'off', 'fail'].includes(s)) return 'bg-red-100 text-red-600';
//     if (['up', 'on', 'alive'].includes(s)) return 'bg-green-100 text-green-600';
//     return 'bg-gray-100 text-gray-600';
//   };

//   const getStatusIcon = (status) => {
//     const s = (status || '').toLowerCase();
//     if (['down', 'off', 'fail'].includes(s)) return <AlertTriangle size={12} />;
//     if (['up', 'on', 'alive'].includes(s)) return <CheckCircle size={12} />;
//     return null;
//   };

//   // ---------- sort ----------
//   const sortData = (key) => {
//     const direction =
//       sortConfig.key === key && sortConfig.direction === 'asc' ? 'desc' : 'asc';

//     setSortConfig({ key, direction });

//     setAlarms((prev) => {
//       const sorted = [...prev].sort((a, b) => {
//         if (key === 'timestamp' || key === 'alarm_generated_time') {
//           return direction === 'asc'
//             ? new Date(a[key] || 0) - new Date(b[key] || 0)
//             : new Date(b[key] || 0) - new Date(a[key] || 0);
//         }
//         return direction === 'asc'
//           ? String(a[key] ?? '').localeCompare(String(b[key] ?? ''))
//           : String(b[key] ?? '').localeCompare(String(a[key] ?? ''));
//       });
//       return sorted;
//     });
//   };

//   // ---------- column resize ----------
//   const startResizing = (e, columnKey) => {
//     e.preventDefault();
//     const columnElement = e.target.parentElement;
//     resizeRef.current = {
//       column: columnElement,
//       startX: e.clientX,
//       startWidth: columnElement.offsetWidth,
//     };
//     setIsResizing(columnKey);
//   };

//   useEffect(() => {
//     const handleMouseMove = (e) => {
//       if (!isResizing) return;
//       const deltaX = e.clientX - resizeRef.current.startX;
//       const tableWidth = resizeRef.current.column.parentElement.offsetWidth;
//       const newWidthPx = Math.max(60, resizeRef.current.startWidth + deltaX);
//       const newPct = `${(newWidthPx / tableWidth) * 100}%`;
//       setColumnWidths((prev) => ({ ...prev, [isResizing]: newPct }));
//     };
//     const handleMouseUp = () => setIsResizing(null);

//     if (isResizing) {
//       document.addEventListener('mousemove', handleMouseMove);
//       document.addEventListener('mouseup', handleMouseUp);
//     }
//     return () => {
//       document.removeEventListener('mousemove', handleMouseMove);
//       document.removeEventListener('mouseup', handleMouseUp);
//     };
//   }, [isResizing]);

//   // ---------- socket + initial fetch ----------
//   useEffect(() => {
//     const socket = io(API_BASE_URL, { withCredentials: true });
//     socketRef.current = socket;

//     socket.on('connect', () => console.log('Socket connected'));

//     // Bulk / full refresh for ethernet
//     socket.on('categorizedAlarmDataUpdate', (eventData) => {
//       //if (eventData.category !== 'ethernet') return;

//       const list = (eventData.data?.alarms || [])
//        // .map((a) => ({ ...a, category: 'Ethernet' })) // consistent display value
//         .filter((a, i, self) => self.findIndex((b) => b.id === a.id) === i)
//         .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
//         .slice(0, LIMIT);

//       setAlarms(list);
//       setTotalCount(eventData.data?.total || list.length);
//     });

//     // Single new alarm
//     socket.on('newAlarm', ({ category, alarm }) => {
//       // backend may send 'ethernet' or 'ethernet_status'
//      // console.log("new alarms ... ");
//     //  if (category !== 'ethernet' && category !== 'ethernet_status') return;

//       const updated = { ...alarm, category: category }; //'Ethernet' };

//       setAlarms((prev) => {
//         const next = [updated, ...prev]
//           .filter((a, i, self) => self.findIndex((b) => b.id === a.id) === i)
//           .slice(0, LIMIT);
//         return next;
//       });
//       setTotalCount((c) => c + 1);
//     });

//     // Initial REST load
//     const fetchInitial = async () => {
//       try {
//         const { data } = await axios.get(`${API_BASE_URL}/api/alarms/ethernet`, {
//           params: { limit: LIMIT },
//           withCredentials: true,
//         });

//         // const list = (data.alarms || [])
//         //   .map((a) => ({
//         //     ...a,
//         //     id: a.id , //id: a.id || `ethernet-${a.SNo}`,
//         //    // category: 'Ethernet1',
//         //   }))
//         //   .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
//         //   .slice(0, LIMIT);
        
//         //   console.log("list",list);

//         const list = (data.alarms || [])
//           .map((a) => {
//             // Format to yyyy-MM-dd HH:mm:ss (UTC)
//             const formattedTime = a.alarm_generated_time
//               ? new Date(a.alarm_generated_time)
//                   .toISOString()
//                   .replace('T', ' ')
//                   .slice(0, 19)
//               : null;

//             return {
//               ...a,
//               id: a.id, // id: a.id || `ethernet-${a.SNo}`,
//               // category: 'Ethernet1',
//               alarm_generated_time: formattedTime,   // overwrite with formatted time
//               // OR keep original and add a new field:
//               // timestamp: formattedTime,
//             };
//           })
//           .sort((a, b) => new Date(b.alarm_generated_time) - new Date(a.alarm_generated_time)) // use the correct field
//           .slice(0, LIMIT);

//    // console.log("list", list);
       
//         setAlarms(list);
//         setTotalCount(data.total || list.length);
//       } catch (err) {
//         console.error(err);
//       } finally {
//         setIsLoading(false);
//       }
//     };

//     fetchInitial();

//     return () => {
//       socket.off('categorizedAlarmDataUpdate');
//       socket.off('newAlarm');
//       socket.disconnect();
//       socketRef.current = null;
//     };
//   }, []);

//   // ---------- row renderer ----------
//   const Row = ({ index, style }) => {
//     const alarm = alarms[index];
//     if (!alarm) return null;

//     return (
//       <div
//         style={style}
//         className="flex border-b border-gray-200 hover:bg-gray-50 text-xs"
//         title={alarm.port_status}
//       >
//         <div className="px-3 py-0.5 truncate border-r border-gray-200" style={{ width: columnWidths.node_name, minWidth: 80 }}>
//           {alarm.node_name || 'Unknown'}
//         </div>
//         <div className="px-3 py-0.5 truncate border-r border-gray-200" style={{ width: columnWidths.model, minWidth: 80 }}>
//           {alarm.model || 'Unknown'}
//         </div>
//         {/* <div className="px-3 py-0.5 truncate border-r border-gray-200" style={{ width: columnWidths.nw_ring, minWidth: 80 }}>
//           {alarm.nw_ring || 'N/A'}
//         </div> */}
//         <div className="px-3 py-0.5 truncate border-r border-gray-200" style={{ width: columnWidths.ip_address, minWidth: 80 }}>
//           {alarm.ip_address || 'N/A'}
//         </div>
//         <div
//           className="px-3 py-0.5 truncate border-r border-gray-200 text-center bg-yellow-100"
//           style={{ width: columnWidths.category, minWidth: 80 }}
//         >
//           {alarm.category || 'NA'}
//         </div>
//         <div className="px-3 py-0.5 truncate border-r border-gray-200" style={{ width: columnWidths.port, minWidth: 80 }}>
//           {alarm.port || 'N/A'}
//         </div>
//         <div className="px-3 py-0.5 truncate border-r border-gray-200 flex items-center" style={{ width: columnWidths.port_status, minWidth: 80 }}>
//           <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium ${getStatusStyle(alarm.port_status)}`}>
//             {getStatusIcon(alarm.port_status)}
//             <span className="ml-0.5">{alarm.port_status || 'N/A'}</span>
//           </span>
//         </div>
//         <div className="px-3 py-0.5 truncate border-r border-gray-200" style={{ width: columnWidths.alarm_generated_time, minWidth: 80 }}>
//           {alarm.alarm_generated_time || alarm.timestamp || 'N/A'}
//         </div>
//       </div>
//     );
//   };

//   // ---------- render ----------
//   return (
//     <div className="relative bg-white text-black flex flex-col h-full">
//       {/* toolbar */}
//       <div className="absolute top-1 right-1 flex items-center space-x-1 z-20">
//         <span
//           className="inline-flex items-center px-1.5 rounded-full text-xs font-medium text-cyan-900 animate-pulse cursor-help"
//           title="Latest 1000 real-time Ethernet alarms for today"
//         >
//           Realtime Ethernet Alarm Monitor
//         </span>
//         <button onClick={onMinimize} className="w-6 h-6 flex items-center justify-center text-gray-600 hover:bg-orange-400 rounded" title="Minimize">
//           <Minus size={12} />
//         </button>
//         <button onClick={onMaximize} className="w-6 h-6 flex items-center justify-center text-gray-600 hover:bg-green-400 rounded" title={isMaximized ? 'Restore' : 'Maximize'}>
//           {isMaximized ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
//         </button>
//         <button onClick={onClose} className="w-6 h-6 flex items-center justify-center text-gray-600 hover:bg-red-400 rounded" title="Close">
//           <X size={12} />
//         </button>
//       </div>

//       {/* header bar */}
//       <div className="bg-gray-200 border-b border-gray-300 px-3 py-1.5 text-xs font-medium flex items-center">
//          Alarms
//         {totalCount > 0 && (
//           <span className="ml-2 px-1.5 py-0.5 bg-gray-700 text-white rounded-full text-[10px]">
//             {totalCount}
//           </span>
//         )}
//       </div>

//       {/* table */}
//       <div className="flex-grow flex flex-col p-1 overflow-hidden">
//         {isLoading ? (
//           <div className="flex justify-center py-6 text-sm text-gray-600">Loading alarms…</div>
//         ) : alarms.length === 0 ? (
//           <div className="flex justify-center py-6 text-sm font-bold text-gray-600 animate-pulse">
//             ------- No Ethernet alarms today -------
//           </div>
//         ) : (
//           <div className="flex-grow overflow-x-auto flex flex-col">
//             {/* sticky header */}
//             <div className="sticky top-0 bg-gray-800 text-white font-semibold text-xs min-w-[900px] z-10">
//               <div className="flex">
//                 {[
//                   { key: 'node_name', label: 'Name' },
//                   { key: 'model', label: 'Model' },
//                  // { key: 'nw_ring', label: 'NW Ring' },
//                   { key: 'ip_address', label: 'IP Address' },
//                   { key: 'category', label: 'Category' },
//                   { key: 'port', label: 'Port' },
//                   { key: 'port_status', label: 'Status' },
//                   { key: 'alarm_generated_time', label: 'Alarm Generated Time' },
//                 ].map(({ key, label }) => (
//                   <div
//                     key={key}
//                     className="px-3 py-1.5 cursor-pointer border-r border-gray-600 relative select-none"
//                     style={{ width: columnWidths[key], minWidth: 80 }}
//                     onClick={() => sortData(key)}
//                   >
//                     {label}
//                     {sortConfig.key === key && (sortConfig.direction === 'asc' ? ' ↑' : ' ↓')}
//                     <div
//                       className="absolute right-0 top-0 h-full w-1.5 cursor-ew-resize bg-gray-500 hover:bg-gray-300"
//                       onMouseDown={(e) => startResizing(e, key)}
//                     />
//                   </div>
//                 ))}
//               </div>
//             </div>

//             {/* virtualized body */}
//             <div className="overflow-y-auto min-w-[900px]" style={{ maxHeight: `calc(${panelHeight}px - 70px)` }}>
//               <List
//                 height={Math.max(100, parseInt(panelHeight, 10) - 70)}
//                 itemCount={alarms.length}
//                 itemSize={24}
//                 width="100%"
//               >
//                 {Row}
//               </List>
//               <div className="py-2 text-center text-xs text-gray-600 italic">
//                 For filtering more traps, refer to the{' '}
//                 <a href="/Alarms" className="text-blue-600 hover:underline">
//                   Alarms
//                 </a>{' '}
//                 page
//               </div>
//             </div>
//           </div>
//         )}
//       </div>
//     </div>
//   );
// };

// export default BottomPanel;
