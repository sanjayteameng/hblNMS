import { useEffect, useState, useRef } from 'react';
import { Bar, Pie } from 'react-chartjs-2';
import io from 'socket.io-client';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
  Chart,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js';
import { API_BASE_URL } from '../config';
import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  format,
  differenceInDays,
} from 'date-fns';

Chart.register(BarElement, CategoryScale, LinearScale, Tooltip, Legend, ArcElement);

const Dashboard = ({ userName, onLogout }) => {
  const [deviceStatusData, setDeviceStatusData] = useState(null);
  const [tableData, setTableData] = useState([]);
  const [deviceCutout, setDeviceCutout] = useState(0);
  const [filter, setFilter] = useState('All');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [groupedAlarmData, setGroupedAlarmData] = useState(null);
  const [timeAggregation, setTimeAggregation] = useState('daily');
  const [monthDate, setMonthDate] = useState(new Date());
  const [singleDate, setSingleDate] = useState(new Date());
  const [barStartDate, setBarStartDate] = useState(null);
  const [barEndDate, setBarEndDate] = useState(null);
  const [tableStartDate, setTableStartDate] = useState(null);
  const [tableEndDate, setTableEndDate] = useState(null);
  // NEW: default to a type that exists in unified_alarm_tb
  const [barAlarmType, setBarAlarmType] = useState('Optical');
  const socketRef = useRef(null);

  useEffect(() => {
    socketRef.current = io(API_BASE_URL, { withCredentials: true });

    socketRef.current.on('deviceStatusUpdate', (data) => {
      setDeviceStatusData(formatDeviceChartData(data.statusCounts));
    });

    socketRef.current.on('connect_error', (error) => {
      console.error('Socket.IO connection error:', error);
    });

    socketRef.current.on('deviceStatusError', (error) => {
      console.error('Socket.IO device status error:', error);
    });

    const saved = JSON.parse(localStorage.getItem('tableFilters') || '{}');
    if (saved.filter) setFilter(saved.filter);
    if (saved.startDate) setTableStartDate(new Date(saved.startDate));
    if (saved.endDate) setTableEndDate(new Date(saved.endDate));

    return () => {
      socketRef.current.disconnect();
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(
      'tableFilters',
      JSON.stringify({
        filter,
        startDate: tableStartDate?.toISOString(),
        endDate: tableEndDate?.toISOString(),
      })
    );
  }, [filter, tableStartDate, tableEndDate]);

  const formatDateForBackend = (date, isEndOfDay = false) => {
    if (!date) return null;
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hours = isEndOfDay ? '23' : '00';
    const minutes = isEndOfDay ? '59' : '00';
    const seconds = isEndOfDay ? '59' : '00';
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  };

  const fetchAlarmDataFromAPI = async (start, end, alarmType) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/alarm-log`, {
        params: {
          startDate: formatDateForBackend(start),
          endDate: formatDateForBackend(end, true),
          alarmType,          // now "Optical" | "Ethernet" | "E1" …
          timeAggregation,
        },
        headers: { 'Content-Type': 'application/json' },
        withCredentials: true,
      });
      return response.data; // still expects { labels, datasets } with "Up Alarms" / "Down Alarms"
    } catch (error) {
      console.error('Error fetching alarm data:', error);
      if (error.response?.status === 401) {
        alert('Unauthorized: Please log in again.');
      } else if (error.response?.data?.error) {
        toast.error(error.response.data.error);
      } else {
        toast.error('Failed to fetch alarm data. Please try again.');
      }
      return { labels: [], datasets: [] };
    }
  };

  const processGroupedAlarms = async () => {
    let start, end;
    if (timeAggregation === 'custom') {
      if (!barStartDate || !barEndDate) {
        toast.warn('Please select both From and To dates.');
        return;
      }
      if (new Date(barEndDate) < new Date(barStartDate)) {
        toast.warn('To Date must be after From Date.');
        return;
      }
      if (differenceInDays(new Date(barEndDate), new Date(barStartDate)) > 31) {
        toast.warn('Custom date range cannot exceed 31 days.');
        return;
      }
      start = startOfDay(new Date(barStartDate));
      end = endOfDay(new Date(barEndDate));
    } else {
      if (timeAggregation === 'monthly' && !monthDate) {
        toast.warn('Please select a month.');
        return;
      }
      if (timeAggregation !== 'monthly' && !singleDate) {
        toast.warn('Please select a date.');
        return;
      }
      if (timeAggregation === 'monthly') {
        start = startOfMonth(new Date(monthDate));
        end = endOfMonth(new Date(monthDate));
      } else {
        end = endOfDay(new Date(singleDate));
        if (timeAggregation === 'daily') {
          start = startOfDay(new Date(singleDate));
        } else if (timeAggregation === 'weekly') {
          start = startOfDay(new Date(singleDate.getTime() - 6 * 24 * 60 * 60 * 1000));
        }
      }
    }

    const data = await fetchAlarmDataFromAPI(start, end, barAlarmType);
    setGroupedAlarmData(data);
  };

  const formatDeviceChartData = (statusCounts) => ({
    labels: ['Active', 'Inactive'],
    datasets: [
      {
        data: [statusCounts.Active || 0, statusCounts.Inactive || 0],
        backgroundColor: ['#5CB338', '#E52020'],
        hoverBackgroundColor: ['#3E8E41', '#B91C1C'],
      },
    ],
  });

  const handleTimeAggregationChange = (e) => {
    const newAggregation = e.target.value;
    setTimeAggregation(newAggregation);
    if (newAggregation === 'custom') {
      setSingleDate(null);
      setMonthDate(null);
      setBarStartDate(null);
      setBarEndDate(null);
    } else if (newAggregation === 'monthly') {
      setSingleDate(null);
      setMonthDate(monthDate || new Date());
      setBarStartDate(null);
      setBarEndDate(null);
    } else {
      setSingleDate(singleDate || new Date());
      setMonthDate(null);
      setBarStartDate(null);
      setBarEndDate(null);
    }
  };

  const handleBarEndDateChange = (e) => {
    const newEndDate = e.target.value ? new Date(e.target.value) : null;
    if (newEndDate && barStartDate && differenceInDays(newEndDate, barStartDate) > 31) {
      toast.warn('Custom date range cannot exceed 31 days.');
      return;
    }
    setBarEndDate(newEndDate);
  };

  const handleBarDateFilter = () => {
    processGroupedAlarms();
  };

  const handleBarDateClear = () => {
    if (timeAggregation === 'custom') {
      setBarStartDate(null);
      setBarEndDate(null);
    } else if (timeAggregation === 'monthly') {
      setMonthDate(new Date());
    } else {
      setSingleDate(new Date());
    }
    setGroupedAlarmData(null);
  };

  const getBarThickness = (labelCount) => {
    if (labelCount > 14) return 10;
    if (labelCount > 7) return 15;
    return 20;
  };

  const ChartSkeleton = () => (
    <div className="animate-pulse w-full h-60 flex flex-col items-center justify-center">
      <div className="w-40 h-40 bg-gray-200 rounded-full mb-4"></div>
      <div className="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
      <div className="h-4 bg-gray-200 rounded w-1/3"></div>
    </div>
  );

  const BarGraphSkeleton = () => (
    <div className="animate-pulse w-full h-60 flex flex-col items-center justify-center">
      <div className="relative w-full h-40 flex items-end">
        <div className="flex items-end justify-around w-full h-full">
          {[...Array(8)].map((_, i) => (
            <div
              key={i}
              className="mx-1 w-6 bg-gray-200 rounded-t"
              style={{ height: `${Math.random() * 70 + 20}%` }}
            />
          ))}
        </div>
        <div className="absolute bottom-0 w-full h-1 bg-gray-200" />
      </div>
      <div className="flex mt-4 justify-center">
        <div className="h-4 w-20 bg-gray-200 rounded mr-4" />
        <div className="h-4 w-20 bg-gray-200 rounded" />
      </div>
    </div>
  );

  const calculateAlarmCounts = () => {
    if (!groupedAlarmData?.datasets) return { up: 0, down: 0, total: 0 };
    const upData = groupedAlarmData.datasets.find((ds) => ds.label === 'Up Alarms')?.data || [];
    const downData = groupedAlarmData.datasets.find((ds) => ds.label === 'Down Alarms')?.data || [];
    const up = upData.reduce((sum, val) => sum + (val || 0), 0);
    const down = downData.reduce((sum, val) => sum + (val || 0), 0);
    return { up, down, total: up + down };
  };

  // Updated for the new media types (Optical / Ethernet / E1 …)
  const getLegendLabels = () => {
    switch (barAlarmType) {
      case 'icmp':
        return { up: 'Alive', down: 'Unreachable', total: 'Total' };
      case 'io':
        return { up: 'On', down: 'Off', total: 'Total' };
      case 'slot':
        return { up: 'Pass', down: 'Fail', total: 'Total' };
      case 'forcepickup':
        return { up: 'ON', down: 'OFF', total: 'Total' };
      // new unified types just use the generic labels
      default:
        return { up: 'Up', down: 'Down', total: 'Total' };
    }
  };

  const CustomLegend = () => {
    const { up, down, total } = calculateAlarmCounts();
    const labels = getLegendLabels();

    return (
      <div className="flex justify-center items-center space-x-6 mb-4">
        {barAlarmType !== 'slot' && (
          <div className="flex items-center">
            <span className="inline-block w-4 h-4 mr-2" style={{ backgroundColor: '#5CB338' }} />
            <span className="text-sm font-medium">
              {labels.up}: {up}
            </span>
          </div>
        )}
        <div className="flex items-center">
          <span className="inline-block w-4 h-4 mr-2" style={{ backgroundColor: '#E52020' }} />
          <span className="text-sm font-medium">
            {labels.down}: {down}
          </span>
        </div>
        <div className="flex items-center">
          <span className="inline-block w-4 h-4 mr-2" style={{ backgroundColor: '#6B7280' }} />
          <span className="text-sm font-medium">
            {labels.total}: {total}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div
      className={`h-screen flex flex-col ${
        isDarkMode ? 'bg-gray-900 text-white' : 'bg-gray-100 text-black'
      }`}
    >
      <div className="flex flex-grow">
        <div className="flex-grow p-4">
          <div className="flex justify-between items-center">
            <h1 className="text-2xl font-bold">Dashboard</h1>
            <div className="flex items-center space-x-4" />
          </div>

          <div className="mt-6 grid grid-cols-2 gap-6">
            {/* Device Status Pie – unchanged */}
            <div className="bg-white shadow-lg rounded-lg p-4 flex flex-col items-center">
              <h2 className="text-xl font-semibold mb-4">Device Status</h2>
              <div className="w-full flex justify-center items-center h-80 mt-8 mb-8">
                {deviceStatusData ? (
                  <Pie
                    data={deviceStatusData}
                    options={{
                      cutout: deviceCutout,
                      responsive: true,
                      maintainAspectRatio: false,
                    }}
                  />
                ) : (
                  <ChartSkeleton />
                )}
              </div>
              <button
                onClick={() => setDeviceCutout((prev) => (prev === 0 ? '50%' : 0))}
                className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md mt-6 hover:bg-gray-300 transition duration-150"
              >
                Toggle Pie/Doughnut View
              </button>
            </div>

            {/* Alarm Status Bar – updated types */}
            <div className="bg-white shadow-lg rounded-lg p-4 flex flex-col items-center w-full">
              <h2 className="text-xl font-semibold mb-4">Alarm Status</h2>

              <div className="w-full flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center space-y-2 sm:space-y-0 sm:space-x-4">
                  {/* NEW OPTIONS matching unified_alarm_tb.type */}
                  <select
                    className="px-4 py-2 border border-gray-300 rounded-md bg-white text-sm text-gray-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 hover:bg-gray-50 transition duration-150 w-full sm:w-auto"
                    value={barAlarmType}
                    onChange={(e) => {
                      setBarAlarmType(e.target.value);
                      setGroupedAlarmData(null);
                    }}
                  >
                    <option value="Optical">Optical</option>
                    <option value="Ethernet">Ethernet</option>
                    <option value="E1">E1</option>
                    {/* keep old ones if backend still supports them */}
                    {/* <option value="rasta">Rasta</option>
                    <option value="io">I/O</option>
                    <option value="slot">Slot</option>
                    <option value="icmp">Health</option>
                    <option value="forcepickup">ForcePickup</option> */}
                  </select>

                  <select
                    className="px-4 py-2 border border-gray-300 rounded-md bg-white text-sm text-gray-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 hover:bg-gray-50 transition duration-150 w-full sm:w-auto"
                    value={timeAggregation}
                    onChange={handleTimeAggregationChange}
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    {/* <option value="monthly">Monthly</option>
                    <option value="custom">Custom</option> */}
                  </select>
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center space-y-2 sm:space-y-0 sm:space-x-2 mt-2 sm:mt-0">
                  {timeAggregation === 'custom' ? (
                    <>
                      <input
                        type="date"
                        value={barStartDate ? format(barStartDate, 'yyyy-MM-dd') : ''}
                        onChange={(e) =>
                          setBarStartDate(e.target.value ? new Date(e.target.value) : null)
                        }
                        className="px-4 py-2 border border-gray-300 rounded-md bg-white text-sm text-gray-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 hover:bg-gray-50 transition duration-150 w-full sm:w-40"
                      />
                      <span className="text-gray-500">-</span>
                      <input
                        type="date"
                        value={barEndDate ? format(barEndDate, 'yyyy-MM-dd') : ''}
                        onChange={handleBarEndDateChange}
                        className="px-4 py-2 border border-gray-300 rounded-md bg-white text-sm text-gray-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 hover:bg-gray-50 transition duration-150 w-full sm:w-40"
                      />
                    </>
                  ) : timeAggregation === 'monthly' ? (
                    <input
                      type="month"
                      value={monthDate ? format(monthDate, 'yyyy-MM') : format(new Date(), 'yyyy-MM')}
                      onChange={(e) =>
                        setMonthDate(e.target.value ? new Date(e.target.value) : null)
                      }
                      className="px-4 py-2 border border-gray-300 rounded-md bg-white text-sm text-gray-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 hover:bg-gray-50 transition duration-150 w-full sm:w-40"
                    />
                  ) : (
                    <input
                      type="date"
                      value={
                        singleDate
                          ? format(singleDate, 'yyyy-MM-dd')
                          : format(new Date(), 'yyyy-MM-dd')
                      }
                      onChange={(e) =>
                        setSingleDate(e.target.value ? new Date(e.target.value) : null)
                      }
                      className="px-4 py-2 border border-gray-300 rounded-md bg-white text-sm text-gray-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 hover:bg-gray-50 transition duration-150 w-full sm:w-40"
                    />
                  )}

                  <button
                    onClick={handleBarDateFilter}
                    disabled={
                      timeAggregation === 'custom'
                        ? !barStartDate || !barEndDate
                        : timeAggregation === 'monthly'
                        ? !monthDate
                        : !singleDate
                    }
                    className={`bg-blue-600 text-white text-sm font-medium px-4 py-2 rounded-md shadow-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 transition duration-150 w-full sm:w-auto ${
                      (timeAggregation === 'custom' && (!barStartDate || !barEndDate)) ||
                      (timeAggregation === 'monthly' && !monthDate) ||
                      (timeAggregation !== 'custom' &&
                        timeAggregation !== 'monthly' &&
                        !singleDate)
                        ? 'opacity-50 cursor-not-allowed'
                        : ''
                    }`}
                  >
                    OK
                  </button>

                  <button
                    onClick={handleBarDateClear}
                    disabled={
                      timeAggregation === 'custom'
                        ? !barStartDate && !barEndDate
                        : timeAggregation === 'monthly'
                        ? !monthDate
                        : !singleDate
                    }
                    className={`bg-gray-500 text-white text-sm font-medium px-4 py-2 rounded-md shadow-md hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-400 transition duration-150 w-full sm:w-auto ${
                      (timeAggregation === 'custom' && !barStartDate && !barEndDate) ||
                      (timeAggregation === 'monthly' && !monthDate) ||
                      (timeAggregation !== 'custom' &&
                        timeAggregation !== 'monthly' &&
                        !singleDate)
                        ? 'opacity-50 cursor-not-allowed'
                        : ''
                    }`}
                  >
                    Clear
                  </button>
                </div>
              </div>

              {groupedAlarmData?.datasets?.length > 0 && <CustomLegend />}

              <div className="w-full flex justify-center items-center h-80 relative overflow-x-auto">
                {groupedAlarmData?.datasets?.length > 0 ? (
                  <Bar
                    data={groupedAlarmData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: { display: false },
                        tooltip: { backgroundColor: 'rgba(0, 0, 0, 0.8)' },
                      },
                      scales: {
                        x: { stacked: false, grid: { display: false } },
                        y: {
                          stacked: false,
                          beginAtZero: true,
                          suggestedMax: 50,
                          ticks: {
                            precision: 0,
                            callback: (value) => value.toLocaleString(),
                          },
                        },
                      },
                      barThickness: getBarThickness(groupedAlarmData.labels.length),
                    }}
                    height={150}
                  />
                ) : (
                  <BarGraphSkeleton />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;


// import { useEffect, useState, useRef } from 'react';
// import { Bar, Pie } from 'react-chartjs-2';
// import io from 'socket.io-client';
// import axios from 'axios';
// import { toast } from 'react-toastify';
// import {
//   Chart,
//   BarElement,
//   CategoryScale,
//   LinearScale,
//   Tooltip,
//   Legend,
//   ArcElement,
// } from 'chart.js';
// import { API_BASE_URL } from '../config';
// import {
//   startOfDay,
//   endOfDay,
//   startOfWeek,
//   endOfWeek,
//   startOfMonth,
//   endOfMonth,
//   format,
//   differenceInDays,
// } from 'date-fns';

// Chart.register(BarElement, CategoryScale, LinearScale, Tooltip, Legend, ArcElement);

// const Dashboard = ({ userName, onLogout }) => {
//   const [deviceStatusData, setDeviceStatusData] = useState(null);
//   const [tableData, setTableData] = useState([]);
//   const [deviceCutout, setDeviceCutout] = useState(0);
//   const [filter, setFilter] = useState('All');
//   const [isDarkMode, setIsDarkMode] = useState(false);
//   const [groupedAlarmData, setGroupedAlarmData] = useState(null);
//   const [timeAggregation, setTimeAggregation] = useState('daily');
//   // CHANGE 1: Set singleDate to today's date by default
//   const [monthDate, setMonthDate] = useState(new Date()); // Defaults to current month/year
//   const [singleDate, setSingleDate] = useState(new Date()); // Defaults to June 18, 2025
//   const [barStartDate, setBarStartDate] = useState(null);
//   const [barEndDate, setBarEndDate] = useState(null);
//   const [tableStartDate, setTableStartDate] = useState(null);
//   const [tableEndDate, setTableEndDate] = useState(null);
//   const [barAlarmType, setBarAlarmType] = useState('optical');
//   const socketRef = useRef(null);

//   useEffect(() => {
//     socketRef.current = io(API_BASE_URL, { withCredentials: true });

//     socketRef.current.on('deviceStatusUpdate', (data) => {
//       setDeviceStatusData(formatDeviceChartData(data.statusCounts));
//     });

//     socketRef.current.on('connect_error', (error) => {
//       console.error('Socket.IO connection error:', error);
//     });

//     socketRef.current.on('deviceStatusError', (error) => {
//       console.error('Socket.IO device status error:', error);
//     });

//     const saved = JSON.parse(localStorage.getItem('tableFilters') || '{}');
//     if (saved.filter) setFilter(saved.filter);
//     if (saved.startDate) setTableStartDate(new Date(saved.startDate));
//     if (saved.endDate) setTableEndDate(new Date(saved.endDate));

//     return () => {
//       socketRef.current.disconnect();
//     };
//   }, []);

//   useEffect(() => {
//     localStorage.setItem(
//       'tableFilters',
//       JSON.stringify({
//         filter,
//         startDate: tableStartDate?.toISOString(),
//         endDate: tableEndDate?.toISOString(),
//       })
//     );
//   }, [filter, tableStartDate, tableEndDate]);

//   // Format date for backend API (from Alarms.js)
//   const formatDateForBackend = (date, isEndOfDay = false) => {
//     if (!date) return null;
//     const d = new Date(date);
//     const year = d.getFullYear();
//     const month = String(d.getMonth() + 1).padStart(2, '0');
//     const day = String(d.getDate()).padStart(2, '0');
//     const hours = isEndOfDay ? '23' : '00';
//     const minutes = isEndOfDay ? '59' : '00';
//     const seconds = isEndOfDay ? '59' : '00';
//     return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
//   };

//   // Fetch data from API for Bar Chart
// // Fetch data from API for Bar Chart
// const fetchAlarmDataFromAPI = async (start, end, alarmType) => {
//   try {
//     const response = await axios.get(`${API_BASE_URL}/api/alarm-log`, {
//       params: {
//         startDate: formatDateForBackend(start),
//         endDate: formatDateForBackend(end, true),
//         alarmType,
//         timeAggregation,
//       },
//       headers: {
//         'Content-Type': 'application/json',
//       },
//       withCredentials: true,
//     });
//     // console.log('Fetched aggregated alarm data:', response.data);
//     return response.data;
//   } catch (error) {
//     console.error('Error fetching alarm data:', error);
//     if (error.response && error.response.status === 401) {
//       alert('Unauthorized: Please log in again.');
//     } else if (error.response && error.response.data.error) {
//       toast.error(error.response.data.error); // Display server error to user
//     } else {
//       toast.error('Failed to fetch alarm data. Please try again.');
//     }
//     return { labels: [], datasets: [] };
//   }
// };

// // Update processGroupedAlarms to set the data directly
// const processGroupedAlarms = async () => {
//   let start, end;
//   if (timeAggregation === 'custom') {
//     if (!barStartDate || !barEndDate) {
//       toast.warn('Please select both From and To dates.');
//       return;
//     }
//     if (new Date(barEndDate) < new Date(barStartDate)) {
//       toast.warn('To Date must be after From Date.');
//       return;
//     }
//     if (differenceInDays(new Date(barEndDate), new Date(barStartDate)) > 31) {
//       toast.warn('Custom date range cannot exceed 31 days.');
//       return;
//     }
//     start = startOfDay(new Date(barStartDate));
//     end = endOfDay(new Date(barEndDate));
//   } else {
//     if (timeAggregation === 'monthly' && !monthDate) {
//       toast.warn('Please select a month.');
//       return;
//     }
//     if (timeAggregation !== 'monthly' && !singleDate) {
//       toast.warn('Please select a date.');
//       return;
//     }
//     if (timeAggregation === 'monthly') {
//       start = startOfMonth(new Date(monthDate));
//       end = endOfMonth(new Date(monthDate));
//     } else {
//       end = endOfDay(new Date(singleDate));
//       if (timeAggregation === 'daily') {
//         start = startOfDay(new Date(singleDate));
//       } else if (timeAggregation === 'weekly') {
//         start = startOfDay(new Date(singleDate.getTime() - 6 * 24 * 60 * 60 * 1000));
//       }
//     }
//   }

//   const data = await fetchAlarmDataFromAPI(
//     formatDateForBackend(start),
//     formatDateForBackend(end, true),
//     barAlarmType
//   );

//   setGroupedAlarmData(data); // Directly set the aggregated data
// };



//   const formatDeviceChartData = (statusCounts) => ({
//     labels: ['Active', 'Inactive'],
//     datasets: [
//       {
//         data: [statusCounts.Active || 0, statusCounts.Inactive || 0],
//         backgroundColor: ['#5CB338', '#E52020'],
//         hoverBackgroundColor: ['#3E8E41', '#B91C1C'],
//       },
//     ],
//   });

//   // CHANGE 4: Handle timeAggregation change to reset dates and trigger fetch if needed
//   const handleTimeAggregationChange = (e) => {
//   const newAggregation = e.target.value;
//   setTimeAggregation(newAggregation);
//   if (newAggregation === 'custom') {
//     setSingleDate(null); // Clear singleDate
//     setMonthDate(null); // Clear monthDate
//     setBarStartDate(null);
//     setBarEndDate(null);
//   } else if (newAggregation === 'monthly') {
//     setSingleDate(null); // Clear singleDate
//     setMonthDate(monthDate || new Date()); // Default to current month
//     setBarStartDate(null);
//     setBarEndDate(null);
//   } else {
//     // For daily/weekly
//     setSingleDate(singleDate || new Date());
//     setMonthDate(null); // Clear monthDate
//     setBarStartDate(null);
//     setBarEndDate(null);
//   }
// };

//   // CHANGE 5: Handle barEndDate change with 31-day restriction
//   const handleBarEndDateChange = (e) => {
//     const newEndDate = e.target.value ? new Date(e.target.value) : null;
//     if (newEndDate && barStartDate && differenceInDays(newEndDate, barStartDate) > 31) {
//       toast.warn('Custom date range cannot exceed 31 days.');
//       return;
//     }
//     setBarEndDate(newEndDate);
//   };

//   const handleBarDateFilter = () => {
//     processGroupedAlarms();
//   };

//   const handleBarDateClear = () => {
//   if (timeAggregation === 'custom') {
//     setBarStartDate(null);
//     setBarEndDate(null);
//   } else if (timeAggregation === 'monthly') {
//     setMonthDate(new Date()); // Reset to current month
//   } else {
//     setSingleDate(new Date()); // Reset to today for daily/weekly
//   }
//   setGroupedAlarmData(null);
// };

//   const getBarThickness = (labelCount) => {
//     if (labelCount > 14) return 10;
//     if (labelCount > 7) return 15;
//     return 20;
//   };

//   const ChartSkeleton = () => (
//     <div className="animate-pulse w-full h-60 flex flex-col items-center justify-center">
//       <div className="w-40 h-40 bg-gray-200 rounded-full mb-4"></div>
//       <div className="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
//       <div className="h-4 bg-gray-200 rounded w-1/3"></div>
//     </div>
//   );

//   const BarGraphSkeleton = () => (
//     <div className="animate-pulse w-full h-60 flex flex-col items-center justify-center">
//       <div className="relative w-full h-40 flex items-end">
//         <div className="flex items-end justify-around w-full h-full">
//           {[...Array(8)].map((_, i) => (
//             <div
//               key={i}
//               className="mx-1 w-6 bg-gray-200 rounded-t"
//               style={{ height: `${Math.random() * 70 + 20}%` }}
//             ></div>
//           ))}
//         </div>
//         <div className="absolute bottom-0 w-full h-1 bg-gray-200"></div>
//       </div>
//       <div className="flex mt-4 justify-center">
//         <div className="h-4 w-20 bg-gray-200 rounded mr-4"></div>
//         <div className="h-4 w-20 bg-gray-200 rounded"></div>
//       </div>
//     </div>
//   );


//   // Calculate alarm counts from groupedAlarmData
// const calculateAlarmCounts = () => {
//   if (!groupedAlarmData || !groupedAlarmData.datasets) {
//     return { up: 0, down: 0, total: 0 };
//   }
//   const upData = groupedAlarmData.datasets.find((ds) => ds.label === 'Up Alarms')?.data || [];
//   const downData = groupedAlarmData.datasets.find((ds) => ds.label === 'Down Alarms')?.data || [];
//   const up = upData.reduce((sum, val) => sum + (val || 0), 0);
//   const down = downData.reduce((sum, val) => sum + (val || 0), 0);
//   const total = up + down;
//   return { up, down, total };
// };


// // Map alarm type to custom legend labels
// const getLegendLabels = () => {
//   switch (barAlarmType) {
//     case 'icmp':
//       return { up: 'Alive', down: 'Unreachable', total: 'Total' };
//       case 'io':
//       return { up: 'On', down: 'Off', total: 'Total' };
//     case 'slot':
//       return { up: 'Pass', down: 'Fail', total: 'Total' };
//     case 'forcepickup':
//       return { up: 'ON', down: 'OFF', total: 'Total' };      
//     default:
//       return { up: 'Up', down: 'Down', total: 'Total' };
//   }
// };

// // Custom legend component
// const CustomLegend = () => {
//   const { up, down, total } = calculateAlarmCounts();
//   const labels = getLegendLabels();

//   return (
//     <div className="flex justify-center items-center space-x-6 mb-4">
//       {/* Show "Up"/Pass label only if NOT slot */}
//       {barAlarmType !== 'slot' && (
//         <div className="flex items-center">
//           <span
//             className="inline-block w-4 h-4 mr-2"
//             style={{ backgroundColor: '#5CB338' }}
//           ></span>
//           <span className="text-sm font-medium">
//             {labels.up}: {up}
//           </span>
//         </div>
//       )}

//       {/* Always show Down/Fail */}
//       <div className="flex items-center">
//         <span
//           className="inline-block w-4 h-4 mr-2"
//           style={{ backgroundColor: '#E52020' }}
//         ></span>
//         <span className="text-sm font-medium">
//           {labels.down}: {down}
//         </span>
//       </div>

//       {/* Always show Total */}
//       <div className="flex items-center">
//         <span
//           className="inline-block w-4 h-4 mr-2"
//           style={{ backgroundColor: '#6B7280' }}
//         ></span>
//         <span className="text-sm font-medium">
//           {labels.total}: {total}
//         </span>
//       </div>
//     </div>
//   );
// };



//   return (
//     <div
//       className={`h-screen flex flex-col ${
//         isDarkMode ? 'bg-gray-900 text-white' : 'bg-gray-100 text-black'
//       }`}
//     >
//       <div className="flex flex-grow">
//         <div className="flex-grow p-4">
//           <div className="flex justify-between items-center">
//             <h1 className="text-2xl font-bold">Dashboard</h1>
//             <div className="flex items-center space-x-4"></div>
//           </div>
//           <div className="mt-6 grid grid-cols-2 gap-6">
//             <div className="bg-white shadow-lg rounded-lg p-4 flex flex-col items-center">
//               <h2 className="text-xl font-semibold mb-4">Device Status</h2>
//               <div className="w-full flex justify-center items-center h-80 mt-8 mb-8">
//                 {deviceStatusData ? (
//                   <Pie
                                      
//                     data={deviceStatusData}
//                     options={{ cutout: deviceCutout,
//                         responsive: true,
//                       maintainAspectRatio: false,
//                      }}
//                   />
//                 ) : (
//                   <ChartSkeleton />
//                 )}
//               </div>
//               <button
//                 onClick={() => setDeviceCutout((prev) => (prev === 0 ? '50%' : 0))}
//                 className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md mt-6 hover:bg-gray-300 transition duration-150"
//               >
//                 Toggle Pie/Doughnut View
//               </button>
//             </div>
//             <div className="bg-white shadow-lg rounded-lg p-4 flex flex-col items-center w-full">
//               <h2 className="text-xl font-semibold mb-4">Alarm Status</h2>
//               <div className="w-full flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4">
//                 <div className="flex flex-col sm:flex-row items-start sm:items-center space-y-2 sm:space-y-0 sm:space-x-4">
//                   <select
//                     className="px-4 py-2 border border-gray-300 rounded-md bg-white text-sm text-gray-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 hover:bg-gray-50 transition duration-150 w-full sm:w-auto"
//                     value={barAlarmType}
//                     onChange={(e) => {
//                     setBarAlarmType(e.target.value);
//                     setGroupedAlarmData(null);
//                   }}
//                   >
//                     <option value="optical">Optical</option>
//                     <option value="rasta">Rasta</option>
//                     <option value="io">I/O</option>
//                     <option value="slot">Slot</option>
//                     <option value="icmp">Health</option>
//                     <option value="forcepickup">ForcePickup</option>


//                   </select>
                  
//                   <select
//                     className="px-4 py-2 border border-gray-300 rounded-md bg-white text-sm text-gray-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 hover:bg-gray-50 transition duration-150 w-full sm:w-auto"
//                     value={timeAggregation}
//                     onChange={handleTimeAggregationChange}
//                   >
//                     <option value="daily">Daily</option>
//                     <option value="weekly">Weekly</option>
                    
//                    {/* <option value="monthly">Monthly</option>
//                    <option value="custom">Custom</option> */}
//                   </select>
//                 </div>
//                 <div className="flex flex-col sm:flex-row items-start sm:items-center space-y-2 sm:space-y-0 sm:space-x-2 mt-2 sm:mt-0">
//                   {timeAggregation === 'custom' ? (
//                     <>
//                       <input
//                         type="date"
//                         value={barStartDate ? format(barStartDate, 'yyyy-MM-dd') : ''}
//                         onChange={(e) => setBarStartDate(e.target.value ? new Date(e.target.value) : null)}
//                         className="px-4 py-2 border border-gray-300 rounded-md bg-white text-sm text-gray-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 hover:bg-gray-50 transition duration-150 w-full sm:w-40"
//                         aria-label="Select start date"
//                       />
//                       <span className="text-gray-500">-</span>
//                       <input
//                         type="date"
//                         value={barEndDate ? format(barEndDate, 'yyyy-MM-dd') : ''}
//                         onChange={handleBarEndDateChange}
//                         className="px-4 py-2 border border-gray-300 rounded-md bg-white text-sm text-gray-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 hover:bg-gray-50 transition duration-150 w-full sm:w-40"
//                         aria-label="Select end date"
//                       />
//                     </>
//                   ) : timeAggregation === 'monthly' ? (
//                     <input
//                       type="month"
//                       value={monthDate ? format(monthDate, 'yyyy-MM') : format(new Date(), 'yyyy-MM')}
//                       onChange={(e) => setMonthDate(e.target.value ? new Date(e.target.value) : null)}
//                       className="px-4 py-2 border border-gray-300 rounded-md bg-white text-sm text-gray-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 hover:bg-gray-50 transition duration-150 w-full sm:w-40"
//                       aria-label="Select month"
//                     />
//                   ) : (
//                     <input
//                       type="date"
//                       value={singleDate ? format(singleDate, 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd')}
//                       onChange={(e) => setSingleDate(e.target.value ? new Date(e.target.value) : null)}
//                       className="px-4 py-2 border border-gray-300 rounded-md bg-white text-sm text-gray-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 hover:bg-gray-50 transition duration-150 w-full sm:w-40"
//                       aria-label="Select date"
//                     />
//                   )}
//                   <button
//                     onClick={handleBarDateFilter}
//                     disabled={timeAggregation === 'custom' ? !barStartDate || !barEndDate : timeAggregation === 'monthly' ? !monthDate : !singleDate}
//                     className={`bg-blue-600 text-white text-sm font-medium px-4 py-2 rounded-md shadow-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 transition duration-150 w-full sm:w-auto ${
//                       (timeAggregation === 'custom' && (!barStartDate || !barEndDate)) ||
//                       (timeAggregation === 'monthly' && !monthDate) ||
//                       (timeAggregation !== 'custom' && timeAggregation !== 'monthly' && !singleDate)
//                         ? 'opacity-50 cursor-not-allowed'
//                         : ''
//                     }`}
//                   >
//                     OK
//                   </button>
//                   <button
//                     onClick={handleBarDateClear}
//                     disabled={timeAggregation === 'custom' ? !barStartDate && !barEndDate : timeAggregation === 'monthly' ? !monthDate : !singleDate}
//                     className={`bg-gray-500 text-white text-sm font-medium px-4 py-2 rounded-md shadow-md hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-400 transition duration-150 w-full sm:w-auto ${
//                       (timeAggregation === 'custom' && !barStartDate && !barEndDate) ||
//                       (timeAggregation === 'monthly' && !monthDate) ||
//                       (timeAggregation !== 'custom' && timeAggregation !== 'monthly' && !singleDate)
//                         ? 'opacity-50 cursor-not-allowed'
//                         : ''
//                     }`}
//                   >
//                     Clear
//                   </button>
//                 </div>
//               </div>
//               {/* Add CustomLegend here */}
//               {groupedAlarmData && groupedAlarmData.datasets?.length > 0 && <CustomLegend />}
//               <div className="w-full flex justify-center items-center h-80 relative overflow-x-auto">
//                 {groupedAlarmData && groupedAlarmData.datasets?.length > 0 ? (
//                   <Bar
//                     data={groupedAlarmData}
//                     options={{
//                       responsive: true,
//                       maintainAspectRatio: false,
//                       plugins: {
//                         legend: { display: false }, // Disable default legend
//                         tooltip: { backgroundColor: 'rgba(0, 0, 0, 0.8)' },
//                       },
//                       scales: {
//                         x: { stacked: false, grid: { display: false } },
//                         // y: { stacked: false, beginAtZero: true },
//                         y: {
//                           stacked: false,
//                           beginAtZero: true,
//                           suggestedMax: 50, // Ensure minimum range of 0 to 50
//                           ticks: {
//                           precision: 0, // No decimal points
//                           // Remove stepSize to let Chart.js auto-scale
//                           // Optionally, set a dynamic suggestedMax based on data
//                           callback: (value) => value.toLocaleString(), // Format large numbers (e.g., 150,800)
//                         },
//                         },
//                       },
//                       barThickness: getBarThickness(groupedAlarmData.labels.length),
//                     }}
//                     height={150}
//                   />
//                 ) : (
//                   <BarGraphSkeleton />
//                 )}
//               </div>
//             </div>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default Dashboard;