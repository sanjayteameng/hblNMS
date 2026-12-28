import React, { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import { API_BASE_URL } from '../config';
import { Minus, ChevronUp, ChevronDown, X, AlertTriangle, CheckCircle } from 'lucide-react';
import axios from 'axios';
import _ from 'lodash';
import { FixedSizeList as List } from 'react-window';

const LIMIT = 1000;

const BottomPanel = ({ onClose, onMinimize, onMaximize, isMaximized, panelHeight }) => {
  const [alarms, setAlarms] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [sortConfig, setSortConfig] = useState({ key: 'timestamp', direction: 'desc' });
  const [columnWidths, setColumnWidths] = useState({
    node_name: '15%',
    model: '15%',
   // nw_ring: '15%',
    ip_address: '12%',
    category: '15%',
    port: '10%',
    port_status: '15%',
    alarm_generated_time: '18%',
  });
  const [isResizing, setIsResizing] = useState(null);

  const socketRef = useRef(null);
  const resizeRef = useRef({ column: null, startX: 0, startWidth: 0 });

  // ---------- helpers ----------
  const getStatusStyle = (status) => {
    const s = (status || '').toLowerCase();
    if (['down', 'off', 'fail'].includes(s)) return 'bg-red-100 text-red-600';
    if (['up', 'on', 'alive'].includes(s)) return 'bg-green-100 text-green-600';
    return 'bg-gray-100 text-gray-600';
  };

  const getStatusIcon = (status) => {
    const s = (status || '').toLowerCase();
    if (['down', 'off', 'fail'].includes(s)) return <AlertTriangle size={12} />;
    if (['up', 'on', 'alive'].includes(s)) return <CheckCircle size={12} />;
    return null;
  };

  // ---------- sort ----------
  const sortData = (key) => {
    const direction =
      sortConfig.key === key && sortConfig.direction === 'asc' ? 'desc' : 'asc';

    setSortConfig({ key, direction });

    setAlarms((prev) => {
      const sorted = [...prev].sort((a, b) => {
        if (key === 'timestamp' || key === 'alarm_generated_time') {
          return direction === 'asc'
            ? new Date(a[key] || 0) - new Date(b[key] || 0)
            : new Date(b[key] || 0) - new Date(a[key] || 0);
        }
        return direction === 'asc'
          ? String(a[key] ?? '').localeCompare(String(b[key] ?? ''))
          : String(b[key] ?? '').localeCompare(String(a[key] ?? ''));
      });
      return sorted;
    });
  };

  // ---------- column resize ----------
  const startResizing = (e, columnKey) => {
    e.preventDefault();
    const columnElement = e.target.parentElement;
    resizeRef.current = {
      column: columnElement,
      startX: e.clientX,
      startWidth: columnElement.offsetWidth,
    };
    setIsResizing(columnKey);
  };

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isResizing) return;
      const deltaX = e.clientX - resizeRef.current.startX;
      const tableWidth = resizeRef.current.column.parentElement.offsetWidth;
      const newWidthPx = Math.max(60, resizeRef.current.startWidth + deltaX);
      const newPct = `${(newWidthPx / tableWidth) * 100}%`;
      setColumnWidths((prev) => ({ ...prev, [isResizing]: newPct }));
    };
    const handleMouseUp = () => setIsResizing(null);

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  // ---------- socket + initial fetch ----------
  useEffect(() => {
    const socket = io(API_BASE_URL, { withCredentials: true });
    socketRef.current = socket;

    socket.on('connect', () => console.log('Socket connected'));

    // Bulk / full refresh for ethernet
    socket.on('categorizedAlarmDataUpdate', (eventData) => {
      //if (eventData.category !== 'ethernet') return;

      const list = (eventData.data?.alarms || [])
       // .map((a) => ({ ...a, category: 'Ethernet' })) // consistent display value
        .filter((a, i, self) => self.findIndex((b) => b.id === a.id) === i)
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, LIMIT);

      setAlarms(list);
      setTotalCount(eventData.data?.total || list.length);
    });

    // Single new alarm
    socket.on('newAlarm', ({ category, alarm }) => {
      // backend may send 'ethernet' or 'ethernet_status'
     // console.log("new alarms ... ");
    //  if (category !== 'ethernet' && category !== 'ethernet_status') return;

      const updated = { ...alarm, category: category }; //'Ethernet' };

      setAlarms((prev) => {
        const next = [updated, ...prev]
          .filter((a, i, self) => self.findIndex((b) => b.id === a.id) === i)
          .slice(0, LIMIT);
        return next;
      });
      setTotalCount((c) => c + 1);
    });

    // Initial REST load
    const fetchInitial = async () => {
      try {
        const { data } = await axios.get(`${API_BASE_URL}/api/alarms/ethernet`, {
          params: { limit: LIMIT },
          withCredentials: true,
        });

        // const list = (data.alarms || [])
        //   .map((a) => ({
        //     ...a,
        //     id: a.id , //id: a.id || `ethernet-${a.SNo}`,
        //    // category: 'Ethernet1',
        //   }))
        //   .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        //   .slice(0, LIMIT);
        
        //   console.log("list",list);

        const list = (data.alarms || [])
          .map((a) => {
            // Format to yyyy-MM-dd HH:mm:ss (UTC)
            const formattedTime = a.alarm_generated_time
              ? new Date(a.alarm_generated_time)
                  .toISOString()
                  .replace('T', ' ')
                  .slice(0, 19)
              : null;

            return {
              ...a,
              id: a.id, // id: a.id || `ethernet-${a.SNo}`,
              // category: 'Ethernet1',
              alarm_generated_time: formattedTime,   // overwrite with formatted time
              // OR keep original and add a new field:
              // timestamp: formattedTime,
            };
          })
          .sort((a, b) => new Date(b.alarm_generated_time) - new Date(a.alarm_generated_time)) // use the correct field
          .slice(0, LIMIT);

   // console.log("list", list);
       
        setAlarms(list);
        setTotalCount(data.total || list.length);
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchInitial();

    return () => {
      socket.off('categorizedAlarmDataUpdate');
      socket.off('newAlarm');
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  // ---------- row renderer ----------
  const Row = ({ index, style }) => {
    const alarm = alarms[index];
    if (!alarm) return null;

    return (
      <div
        style={style}
        className="flex border-b border-gray-200 hover:bg-gray-50 text-xs"
        title={alarm.port_status}
      >
        <div className="px-3 py-0.5 truncate border-r border-gray-200" style={{ width: columnWidths.node_name, minWidth: 80 }}>
          {alarm.node_name || 'Unknown'}
        </div>
        <div className="px-3 py-0.5 truncate border-r border-gray-200" style={{ width: columnWidths.model, minWidth: 80 }}>
          {alarm.model || 'Unknown'}
        </div>
        {/* <div className="px-3 py-0.5 truncate border-r border-gray-200" style={{ width: columnWidths.nw_ring, minWidth: 80 }}>
          {alarm.nw_ring || 'N/A'}
        </div> */}
        <div className="px-3 py-0.5 truncate border-r border-gray-200" style={{ width: columnWidths.ip_address, minWidth: 80 }}>
          {alarm.ip_address || 'N/A'}
        </div>
        <div
          className="px-3 py-0.5 truncate border-r border-gray-200 text-center bg-yellow-100"
          style={{ width: columnWidths.category, minWidth: 80 }}
        >
          {alarm.category || 'NA'}
        </div>
        <div className="px-3 py-0.5 truncate border-r border-gray-200" style={{ width: columnWidths.port, minWidth: 80 }}>
          {alarm.port || 'N/A'}
        </div>
        <div className="px-3 py-0.5 truncate border-r border-gray-200 flex items-center" style={{ width: columnWidths.port_status, minWidth: 80 }}>
          <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium ${getStatusStyle(alarm.port_status)}`}>
            {getStatusIcon(alarm.port_status)}
            <span className="ml-0.5">{alarm.port_status || 'N/A'}</span>
          </span>
        </div>
        <div className="px-3 py-0.5 truncate border-r border-gray-200" style={{ width: columnWidths.alarm_generated_time, minWidth: 80 }}>
          {alarm.alarm_generated_time || alarm.timestamp || 'N/A'}
        </div>
      </div>
    );
  };

  // ---------- render ----------
  return (
    <div className="relative bg-white text-black flex flex-col h-full">
      {/* toolbar */}
      <div className="absolute top-1 right-1 flex items-center space-x-1 z-20">
        <span
          className="inline-flex items-center px-1.5 rounded-full text-xs font-medium text-cyan-900 animate-pulse cursor-help"
          title="Latest 1000 real-time Ethernet alarms for today"
        >
          Realtime Ethernet Alarm Monitor
        </span>
        <button onClick={onMinimize} className="w-6 h-6 flex items-center justify-center text-gray-600 hover:bg-orange-400 rounded" title="Minimize">
          <Minus size={12} />
        </button>
        <button onClick={onMaximize} className="w-6 h-6 flex items-center justify-center text-gray-600 hover:bg-green-400 rounded" title={isMaximized ? 'Restore' : 'Maximize'}>
          {isMaximized ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
        </button>
        <button onClick={onClose} className="w-6 h-6 flex items-center justify-center text-gray-600 hover:bg-red-400 rounded" title="Close">
          <X size={12} />
        </button>
      </div>

      {/* header bar */}
      <div className="bg-gray-200 border-b border-gray-300 px-3 py-1.5 text-xs font-medium flex items-center">
         Alarms
        {totalCount > 0 && (
          <span className="ml-2 px-1.5 py-0.5 bg-gray-700 text-white rounded-full text-[10px]">
            {totalCount}
          </span>
        )}
      </div>

      {/* table */}
      <div className="flex-grow flex flex-col p-1 overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center py-6 text-sm text-gray-600">Loading alarms…</div>
        ) : alarms.length === 0 ? (
          <div className="flex justify-center py-6 text-sm font-bold text-gray-600 animate-pulse">
            ------- No Ethernet alarms today -------
          </div>
        ) : (
          <div className="flex-grow overflow-x-auto flex flex-col">
            {/* sticky header */}
            <div className="sticky top-0 bg-gray-800 text-white font-semibold text-xs min-w-[900px] z-10">
              <div className="flex">
                {[
                  { key: 'node_name', label: 'Name' },
                  { key: 'model', label: 'Model' },
                 // { key: 'nw_ring', label: 'NW Ring' },
                  { key: 'ip_address', label: 'IP Address' },
                  { key: 'category', label: 'Category' },
                  { key: 'port', label: 'Port' },
                  { key: 'port_status', label: 'Status' },
                  { key: 'alarm_generated_time', label: 'Alarm Generated Time' },
                ].map(({ key, label }) => (
                  <div
                    key={key}
                    className="px-3 py-1.5 cursor-pointer border-r border-gray-600 relative select-none"
                    style={{ width: columnWidths[key], minWidth: 80 }}
                    onClick={() => sortData(key)}
                  >
                    {label}
                    {sortConfig.key === key && (sortConfig.direction === 'asc' ? ' ↑' : ' ↓')}
                    <div
                      className="absolute right-0 top-0 h-full w-1.5 cursor-ew-resize bg-gray-500 hover:bg-gray-300"
                      onMouseDown={(e) => startResizing(e, key)}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* virtualized body */}
            <div className="overflow-y-auto min-w-[900px]" style={{ maxHeight: `calc(${panelHeight}px - 70px)` }}>
              <List
                height={Math.max(100, parseInt(panelHeight, 10) - 70)}
                itemCount={alarms.length}
                itemSize={24}
                width="100%"
              >
                {Row}
              </List>
              <div className="py-2 text-center text-xs text-gray-600 italic">
                For filtering more traps, refer to the{' '}
                <a href="/Alarms" className="text-blue-600 hover:underline">
                  Alarms
                </a>{' '}
                page
              </div>
            </div>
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
// import { Tab, Tabs, TabList, TabPanel } from 'react-tabs';
// import 'react-tabs/style/react-tabs.css';
// import axios from 'axios';
// import _ from 'lodash';
// import { FixedSizeList as List } from 'react-window';

// const BottomPanel = ({ onClose, onMinimize, onMaximize, isMaximized, userName, panelHeight }) => {
  
//   const [alarms, setAlarms] = useState({
//     ethernet: []
//   });
//   const [isLoading, setIsLoading] = useState({ initial: true });
 

//   const [sortConfig, setSortConfig] = useState({
//      ethernet: { key: 'timestamp', direction: 'asc' },
//   });
//   const [columnWidths, setColumnWidths] = useState({
//     node_name: '15%',
//     model: '10%',
//     nw_ring: '15%',
//     ip_address: '10%',
//     Category: '10%',
//     port: '10%',
//     port_status: '10%',
//     alarm_generated_time: '20%',   
//   });

//   const [isResizing, setIsResizing] = useState(null);
 
//  const [totalAlarmsCount, setTotalAlarmsCount] = useState({
//     ethernet: 0
//   });
//   const socketRef = useRef(null);
//   const resizeRef = useRef({ column: null, startX: 0, startWidth: 0 });
//   const limit = 1000;

//   const debouncedSetAlarms = useRef(
//     _.debounce((newAlarms) => {
//       setAlarms(newAlarms);
//     }, 500)
//   ).current;

//   useEffect(() => {
//     socketRef.current = io(`${API_BASE_URL}`, { withCredentials: true });
//     const socket = socketRef.current;

//     socket.on('connect', () => {
//       console.log('Socket connected');
//     });

// //     socket.on('categorizedAlarmDataUpdate', (eventData) => {
// //       try {
// //         let updates = [];
// //         if (eventData.category && eventData.data) {
// //           updates = [{ category: eventData.category, data: eventData.data }];
// //         } else {
// //           updates = Object.entries(eventData).map(([category, data]) => ({
// //             category,
// //             data: {
// //               alarms: data.alarms || [],
// //               total: data.alarms ? data.alarms.length : 0,
// //             },
// //           }));
// //         }

// // updates.forEach(({ category, data }) => {
// //   if (!['optical', 'rasta', 'io', 'slotstatus', 'health', 'forcepickup', 'all'].includes(category)) {
// //     console.error(`Invalid category received: ${category}`);
// //     return;
// //   }

// //   setAlarms((prev) => {
// //     const categoryDisplayMap = {
// //       optical: 'Optical',
// //       rasta: 'Rasta',
// //       io: 'IO',
// //       slotstatus: 'Slot',
// //       health: 'Health',
// //       forcepickup: 'ForcePickup',
// //     };

// //     // Update the specific category
// //     const updatedAlarms = (data.alarms || [])
// //       .map((alarm) => ({
// //         ...alarm,
// //         category:
// //           category === 'all'
// //             ? alarm.category || categoryDisplayMap[category]
// //             : categoryDisplayMap[category],
// //       }))
// //       .filter(
// //         (alarm, index, self) => self.findIndex((a) => a.id === alarm.id) === index
// //       )
// //       .slice(0, 1000)
// //       .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

// //     // Update specific category
// //     const updatedState = { ...prev, [category]: updatedAlarms };

// //     // 🔥 Rebuild "all" tab dynamically after each update
// //     const allCombined = [
// //       ...(updatedState.optical || []),
// //       ...(updatedState.rasta || []),
// //       ...(updatedState.io || []),
// //       ...(updatedState.slotstatus || []),
// //       ...(updatedState.health || []),
// //       ...(updatedState.forcepickup || []),
// //     ]
// //       .filter((alarm, index, self) => self.findIndex((a) => a.id === alarm.id) === index)
// //       .slice(0, 1000)
// //       .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

// //     updatedState.all = allCombined;

// //     return updatedState;
// //   });

// //   // Update total counts per category
// // setTotalAlarmsCount((prev) => {
// //   const updatedCounts = {
// //     ...prev,
// //     [category]: data.total || 0,
// //   };

// //   // 🔥 Recalculate "all" count using the latest updatedCounts
// //   updatedCounts.all =
// //     (updatedCounts.optical || 0) +
// //     (updatedCounts.rasta || 0) +
// //     (updatedCounts.io || 0) +
// //     (updatedCounts.slotstatus || 0) +
// //     (updatedCounts.health || 0) +
// //     (updatedCounts.forcepickup || 0);

// //   return updatedCounts;
// // });
// // });

// //       } catch (error) {
// //         console.error(`Error processing alarm update:`, error);
// //       }
// //     });

// /* ---- SOCKET: BULK UPDATE ---- */
// /* -------------------- SOCKET + INITIAL FETCH -------------------- */
//       socket.on('categorizedAlarmDataUpdate', (eventData) => {
//       if (eventData.category !== 'ethernet') return;


//       const updatedAlarms = (eventData.data?.alarms || [])
//       .map((alarm) => ({ ...alarm, category: 'ethernet' }))
//       .filter((alarm, index, self) =>
//       self.findIndex((a) => a.id === alarm.id) === index
//       )
//       .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
//       .slice(0, limit);


//       setAlarms({ ethernet: updatedAlarms });
//       setTotalAlarmsCount({ ethernet: eventData.data?.total || 0 });
//       });

//     // socket.on('newAlarm', ({ category, alarm }) => {
//     //   try {
//     //     if (!['optical', 'rasta', 'io', 'slotstatus', 'health', 'forcepickup'].includes(category)) {
//     //       console.error(`Invalid category for new alarm: ${category}`);
//     //       return;
//     //     }
//     //     const categoryDisplayMap = {
//     //       optical: 'Optical',
//     //       rasta: 'Rasta',
//     //       io: 'IO',
//     //       slotstatus: 'Slot',
//     //       health: 'Health',
//     //       forcepickup: 'ForcePickup',
//     //     };
//     //     const updatedAlarm = { ...alarm, category: categoryDisplayMap[category] };

//     //     setAlarms((prev) => {
//     //       const updatedCategoryAlarms = [updatedAlarm, ...(prev[category] || [])]
//     //         .filter((a, i, self) => self.findIndex((b) => b.id === a.id) === i)
//     //         .slice(0, 1000)
//     //         .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
//     //       const allAlarms = [updatedAlarm, ...prev.all]
//     //         .filter((a, i, self) => self.findIndex((b) => b.id === a.id) === i)
//     //         .slice(0, 1000)
//     //         .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
//     //       return {
//     //         ...prev,
//     //         [category]: updatedCategoryAlarms,
//     //         all: allAlarms,
//     //       };
//     //     });

//     //     setTotalAlarmsCount((prev) => ({
//     //       ...prev,
//     //       [category]: (prev[category] || 0) + 1,
//     //       all: prev.all + 1,
//     //     }));
//     //   } catch (error) {
//     //     console.error(`Error processing new alarm for ${category}:`, error);
//     //   }
//     // });

//     // socket.on('deleteAlarm', ({ category, id }) => {
//     //   try {
//     //     if (!['optical', 'rasta', 'io', 'slotstatus', 'health', 'forcepickup'].includes(category)) {
//     //       console.error(`Invalid category for delete alarm: ${category}`);
//     //       return;
//     //     }
//     //     setAlarms((prev) => {
//     //       const updatedCategoryAlarms = (prev[category] || []).filter((alarm) => alarm.id !== id).slice(0, 1000);
//     //       const allAlarms = prev.all.filter((alarm) => alarm.id !== id).slice(0, 1000);
//     //       return {
//     //         ...prev,
//     //         [category]: updatedCategoryAlarms,
//     //         all: allAlarms,
//     //       };
//     //     });
//     //     setTotalAlarmsCount((prev) => ({
//     //       ...prev,
//     //       [category]: Math.max(0, (prev[category] || 0) - 1),
//     //       all: Math.max(0, prev.all - 1),
//     //     }));
//     //   } catch (error) {
//     //     console.error(`Error processing delete alarm for ${category}:`, error);
//     //   }
//     // });

//     // socket.on('alarmError', (err) => {
//     //   console.error(`Alarm update error: ${err.message || 'Unknown error'}`);
//     //   setIsLoading({ initial: false });
//     // });


//     /* ---- SOCKET: NEW ALARM ---- */
//     socket.on('newAlarm', ({ category, alarm }) => {
     
//     if (category !== 'ethernet_status') return;
//    // category='ethernet';
// //   console.log(alarm);
//     const updatedAlarm = { ...alarm, category: 'ethernet' };

//     setAlarms((prev) => ({
//     ethernet: [updatedAlarm, ...prev.ethernet]
//     .filter((a, i, self) => self.findIndex((b) => b.id === a.id) === i)
//     .slice(0, limit),
//     }));

//     setTotalAlarmsCount((prev) => ({
//     optical: prev.optical + 1,
//     }));
//     });

//     /* ---- INITIAL REST FETCH ---- */
//     const fetchInitialAlarms = async () => {
//       try {    
        
//         console.log("...........");
//        //  const response = await axios.get(`${API_BASE_URL}/api/alarms/${category}`, {
//             const response = await axios.get(`${API_BASE_URL}/api/alarms/ethernet`, {
//             params: { limit },
//             withCredentials: true,
//             }); 
//             //console.log(response.data.alarms);
//             const ethernetAlarms = (response.data.alarms || [])
//             .map((alarm) => ({
//             ...alarm,
//             id: `ethernet-${alarm.id || alarm.SNo}`,
//             category: 'ethernet',
//             }))
//             .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
//             .slice(0, limit);

//             setAlarms({ ethernet: ethernetAlarms });
//             setTotalAlarmsCount({ ethernet: response.data.total || 0 });
//             setIsLoading({ initial: false });
//           } catch (error) {
//           console.error(error);
//           setIsLoading({ initial: false });
//       }
//     };

//     fetchInitialAlarms();

//     return () => {
//       socket.off('categorizedAlarmDataUpdate');
//       socket.off('newAlarm');
//       // socket.off('deleteAlarm');
//       // socket.off('alarmError');
//       socket.disconnect();
//       socketRef.current = null;
//       debouncedSetAlarms.cancel();
//     };
//   }, []);

//   /* -------------------- STATUS HELPERS -------------------- */
//     const getStatusStyle = (status) => {
//     const s = status?.toLowerCase();
//     return s === 'down' || s === 'off' || s === 'fail'
//     ? 'bg-red-100 text-red-600'
//     : s === 'up' || s === 'on' || s === 'alive'
//     ? 'bg-green-100 text-green-600'
//     : 'bg-gray-100 text-gray-600';
//     };

//     const getStatusIcon = (status) => {
//     const s = status?.toLowerCase();
//     if (['down', 'off', 'fail'].includes(s)) return <AlertTriangle size={12} />;
//     if (['up', 'on', 'alive'].includes(s)) return <CheckCircle size={12} />;
//     return null;
//     };

//   const sortData = (key) => {
//     const direction = sortConfig.ethernet.direction === 'asc' ? 'desc' : 'asc';

//     setSortConfig({ ethernet: { key, direction } });

//     setAlarms((prev) => ({
//     optical: [...prev.ethernet].sort((a, b) => {
//       if (key === 'timestamp') {
//         return direction === 'asc'
//         ? new Date(a[key]) - new Date(b[key])
//         : new Date(b[key]) - new Date(a[key]);
//       }
//       return direction === 'asc'
//         ? String(a[key] || '').localeCompare(String(b[key] || ''))
//         : String(b[key] || '').localeCompare(String(a[key] || ''));
//       }),
//     }));
//   };

//   /* -------------------- RESIZE -------------------- */
//   const startResizing = (e, columnKey) => {
//     e.preventDefault();
//     const columnElement = e.target.parentElement;
//     const startWidth = columnElement.offsetWidth;
//     setIsResizing(columnKey);
//     resizeRef.current = { column: columnElement, startX: e.clientX, startWidth };
//   };

//   useEffect(() => {
//     const handleMouseMove = (e) => {
//       if (isResizing) {
//         const deltaX = e.clientX - resizeRef.current.startX;
//         const tableWidth = resizeRef.current.column.parentElement.offsetWidth;
//         const newWidthPx = Math.max(50, resizeRef.current.startWidth + deltaX);
//         const newPercentage = `${(newWidthPx / tableWidth) * 100}%`;
//         setColumnWidths((prev) => ({ ...prev, [isResizing]: newPercentage }));
//       }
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

//   /* -------------------- RENDER TABLE -------------------- */ 
//    //const renderTabContent = (category, tabName) => {
//     const renderTabContent = () => {
//     const dataToRender = alarms.ethernet; //alarms[category];

//     const Row = ({ index, style }) => {
//       const alarm = dataToRender[index];
//        console.log(" alarm.category", alarm.category);
//       return (
//         <div
//           style={style}
//           key={alarm.id}
//           className="flex border-b border-gray-200 hover:bg-gray-100"
//           title={alarm.status} >
//           <div className="px-3 py-0.5 truncate border-r border-gray-200 text-xs"
//             style={{ width: columnWidths.node_name, minWidth: '80px' }} >
//             {alarm.node_name || 'Unknown'}
//           </div>
//           <div className="px-3 py-0.5 truncate border-r border-gray-200 text-xs"
//             style={{ width: columnWidths.model, minWidth: '80px' }} >
//             {alarm.model || 'Unknown'}
//           </div>

//            <div className="px-3 py-0.5 truncate border-r border-gray-200 text-xs"
//             style={{ width: columnWidths.nw_ring, minWidth: '80px' }} >
//             {alarm.nw_ring || 'N/A'}
//           </div>

//          <div className="px-3 py-0.5 truncate border-r border-gray-200 text-xs"
//             style={{ width: columnWidths.ip_address, minWidth: '80px' }} >
//             {alarm.ip_address || 'N/A'}
//           </div>
         

//           <div className={`px-3 py-0.5 truncate border-r border-gray-200 text-xs text-center ${
//               alarm.category === 'E1' ? 'bg-blue-100' :
//               alarm.category === 'Optical' ? 'bg-purple-100' :
//               alarm.category === 'Ethernet' ? 'bg-yellow-100' :            
//               'bg-gray-100 text-gray-700'
//             }`}
//             style={{ width: columnWidths.category, minWidth: '80px' }} >
//             {alarm.category || 'N/A'}
//           </div> 

//           <div className="px-3 py-0.5 truncate border-r border-gray-200 text-xs"
//             style={{ width: columnWidths.port, minWidth: '80px' }} >
//             {alarm.port || 'N/A'}
//           </div>

//           <div className="px-3 py-0.5 truncate border-r border-gray-200 flex items-center space-x-1 text-xs"
//             style={{ width: columnWidths.port_status, minWidth: '80px' }} >
//             <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium ${getStatusStyle(alarm.port_status)}`} >
//               {getStatusIcon(alarm.port_status)}
//               <span className="ml-0.5">{alarm.port_status || 'N/A'}</span>
//             </span>
//           </div>
         
//           <div
//             className="px-3 py-0.5 truncate border-r border-gray-200 text-xs"
//             style={{ width: columnWidths.alarm_generated_time, minWidth: '80px' }} >
//             {alarm.alarm_generated_time || 'N/A'}
//           </div>
         
//         </div>
//       );
//     };

//     return (
//       <div className="flex flex-col h-full">
//         <div className="flex-grow flex flex-col p-1 bg-white rounded shadow">
//           {isLoading.initial ? (
//             <div className="flex justify-center py-3">
//               <span className="text-gray-600 text-sm">Loading alarms...</span>
//             </div>
//           ) : dataToRender.length === 0 ? (
//             <div className="flex justify-center py-3">
//               <span className="text-gray-600 text-sm font-bold animate-pulse">
//                 ------- No alarms today ------
//               </span>
//             </div>
//           ) : (
//             <div className="flex-grow overflow-x-auto flex flex-col">
//               <div className="sticky top-0 bg-gray-800 text-white font-semibold text-xs min-w-[900px] z-10">
//                 <div className="flex">
//                   {[
//                     { key: 'node_name', label: 'Name' },
//                     { key: 'model', label: 'Model' },
//                     { key: 'nw_ring', label: 'NW Ring' },
//                     { key: 'ip_address', label: 'IP Address' },
//                     { key: 'category', label: 'Category' },
//                     { key: 'port', label: 'Port' },
//                     { key: 'port_status', label: 'Status ' },
                  
//                     { key: 'alarm_generated_time', label: 'Alarm Generated Time' },
                 
//                   ].map(({ key, label }) => (
//                     <div
//                       key={key}
//                       className="px-3 py-1.5 cursor-pointer border-r border-gray-600 relative"
//                       style={{ width: columnWidths[key], minWidth: '80px' }}
//                       onClick={() => sortData(key, category)}
//                     >
//                       {label}
//                       {/* {sortConfig[category]?.key === key && (sortConfig[category].direction === 'asc' ? '↑' : '↓')} */}
//                       <div
//                         className="absolute right-0 top-0 h-full w-1.5 cursor-ew-resize bg-gray-500"
//                         onMouseDown={(e) => startResizing(e, key)}
//                       />
//                     </div>
//                   ))}
//                 </div>
//               </div>
//               <div
//                 className="overflow-y-auto min-w-[900px]"
//                 style={{ maxHeight: `calc(${panelHeight}px - 60px)` }}
//               >
//                 <List
//                   height={parseInt(panelHeight) - 60}
//                   itemCount={dataToRender.length}
//                   itemSize={24}
//                   width="100%"
//                 >
//                   {Row}
//                 </List>
//                 <div className="py-2 text-center text-xs text-gray-800 italic">
//                   For filtering more traps, refer to the{' '}
//                   <a href="/Alarms" className="text-blue-600 hover:underline">
//                     Alarms
//                   </a>{' '}
//                   Page
//                 </div>
//               </div>
//             </div>
//           )}
//         </div>
//       </div>
//     );
//   };


//   return (
//       <div className="relative bg-white text-black flex flex-col h-full">
//         <div className="absolute top-1 right-1 flex items-center space-x-1">
//           <span
//             className="inline-flex items-center px-1 rounded-full text-xs font-medium text-cyan-900 animate-pulse cursor-help"
//             title="This panel shows the latest 1000 real-time alarms for the current day"
//           >
//             Realtime Alarm Monitor
//           </span>
//           <button
//             onClick={onMinimize}
//             className="w-6 h-6 flex items-center justify-center text-gray-600 hover:bg-orange-400 rounded cursor-pointer"
//             title="Minimize"
//           >
//             <Minus size={12} />
//           </button>
//           <button
//             onClick={onMaximize}
//             className="w-6 h-6 flex items-center justify-center text-gray-600 hover:bg-green-400 rounded cursor-pointer"
//             title={isMaximized ? 'Restore' : 'Maximize'}
//           >
//             {isMaximized ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
//           </button>
//           <button
//             onClick={onClose}
//             className="w-6 h-6 flex items-center justify-center text-gray-600 hover:bg-red-400 rounded cursor-pointer"
//             title="Close"
//           >
//             <X size={12} />
//           </button>
//         </div>

//         <Tabs className="flex-grow flex flex-col">
//           <TabList className="flex bg-gray-200 border-b border-gray-300">
//             <Tab
//               className="px-3 py-1.5 cursor-pointer text-xs font-medium text-black focus:outline-none focus:bg-gray-300"
//               selectedClassName="bg-gray-300"
//             >
//               Alarms
//               {/* Alarms ({totalAlarmsCount.all}) */}
//             </Tab>
   
//           </TabList>

//           <TabPanel>{renderTabContent()}</TabPanel>
//           {/* <TabPanel>{renderTabContent('optical', 'Optical Status')}</TabPanel>
//           <TabPanel>{renderTabContent('rasta', 'Rasta Status')}</TabPanel>
//           <TabPanel>{renderTabContent('io', 'I/O Status')}</TabPanel>
//           <TabPanel>{renderTabContent('slotstatus', 'Slot Status')}</TabPanel>
//           <TabPanel>{renderTabContent('health', 'Health Status')}</TabPanel>
//           <TabPanel>{renderTabContent('forcepickup', 'ForcePickup Status')}</TabPanel> */}
//         </Tabs>
//       </div>
//     );

// };

// export default BottomPanel;