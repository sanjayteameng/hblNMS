import React, { useEffect, useState, useContext } from 'react';
import Menubar from './Menubar';
import DashboardSidebar from './DashboardSidebar';
import { saveAs } from 'file-saver';
import { API_BASE_URL } from '../config';
import { LogContext } from '../utils/LogContext'; // Adjust the path if necessary

const Logs = ({ userName, onLogout }) => {
  const [alarmLogs, setAlarmLogs] = useState(); // Rename logsData to alarmLogs
  const [filter, setFilter] = useState('All');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [apiStatus, setApiStatus] = useState('Online');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { frontendLogs } = useContext(LogContext); // Access frontendLogs

  useEffect(() => {
    fetchAllLogs(); // Call the combined fetch function
  }, [frontendLogs]); // Only depend on frontendLogs for now, adjust as needed
  

  const [allLogs, setAllLogs] = useState(); // State to hold combined logs

  const fetchAllLogs = () => {
    setLoading(true);
    setError(null);
    // fetchAlarmLogs(); // Fetch alarm logs first

    const combinedLogs = [
      // ...(alarmLogs || []).map((log) => ({ ...log, type: 'Alarm' })),
      ...(frontendLogs || []).map((log) => ({ ...log, type: 'User Action' })),
    ];
    // Sort combined logs by timestamp (assuming both have a timestamp)
    combinedLogs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    setAllLogs(combinedLogs);
    setLoading(false);
  };

  // const uniqueAlarmStatuses = Array.isArray(alarmLogs)
  //   ? [...new Set(alarmLogs.map((log) => log.status))]
  //   : [];
  const uniqueFrontendActions = [
    ...new Set(frontendLogs.map((log) => log.description)),
  ]; // Assuming 'description' in frontend logs
  const allUniqueFilters = [
    'All',
    // ...uniqueAlarmStatuses,
    ...uniqueFrontendActions,
  ];

  const exportToCSV = () => {
    const csvData = allLogs
      .map((row) => Object.values(row).join(','))
      .join('\n');
    const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
    saveAs(blob, 'logs_data.csv');
  };

  return (
    <div
      className={`h-screen overflow-hidden flex flex-col ${
        isDarkMode ? 'bg-gray-900 text-white' : 'bg-gray-100 text-black'
      }`}
    >
      <div className="flex flex-grow">
        <DashboardSidebar />
        <div className="flex-grow p-4">
          <div className="flex justify-between items-center">
            <h1 className="text-2xl font-bold">Logs</h1>
            <div className="flex items-center space-x-4">
              <span
                className={`text-sm px-2 py-1 rounded ${
                  apiStatus === 'Online' ? 'bg-green-500' : 'bg-red-500'
                }`}
              >
                {apiStatus}
              </span>
            </div>
          </div>

          <div className="mt-6">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold">All Logs</h2>
              <div>
                <select
                  className="px-3 py-2 border rounded-md"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="All">All</option>
                  {allUniqueFilters.map((filterOption) => (
                    <option key={filterOption} value={filterOption}>
                      {filterOption}
                    </option>
                  ))}
                </select>
                <button
                  onClick={exportToCSV}
                  className="ml-4 bg-blue-500 text-white px-4 py-2 rounded-md"
                >
                  Export CSV
                </button>
              </div>
            </div>
            <div className="flex-1 bg-white p-4 shadow-lg rounded-md mt-4">
              {loading ? (
                <p>Loading logs...</p>
              ) : error ? (
                <p className="text-red-500">Error loading logs: {error}</p>
              ) : (
                <div className="relative">
                  <div
                    className="overflow-auto"
                    style={{
                      maxHeight: '70vh',
                      borderCollapse: 'separate',
                      borderSpacing: '0px',
                    }}
                  >
                    <div
                      className="sticky top-[0.1%] z-10"
                      style={{
                        background: '#EEEEEE',
                        boxShadow: '0 2px 5px rgba(0, 0, 0, 0.1)',
                      }}
                    >
                      <table className="w-full border-collapse">
                        <thead className="bg-gray-300 border">
                          <tr>
                            <th className="border px-4 py-2 w-[20%] text-left">
                              Timestamp
                            </th>
                            <th className="border px-4 py-2 w-[10%] text-left">
                              Type
                            </th>
                            <th className="border px-4 py-2 w-[70%] text-left">
                              Details
                            </th>
                          </tr>
                        </thead>
                      </table>
                    </div>
                    <table className="w-full border-collapse">
                      <tbody>
                        {allLogs
                          .filter((log) => {
                            if (filter === 'All') return true;
                            if (log.type === 'Alarm')
                              return log.status === filter;
                            if (log.type === 'User Action')
                              return log.description.includes(filter);
                            return false;
                          })
                          .map((log, index) => (
                            <tr key={index} className="border">
                              <td className="border px-4 py-2 w-[20%]">
                                {log.timestamp}
                              </td>
                              <td className="border px-4 py-2 w-[10%]">
                                {log.type}
                              </td>
                              <td className="border px-4 py-2 w-[70%]">
                                {log.type === 'Alarm'
                                  ? `ID: ${log.id}, Status: ${log.status}`
                                  : log.description}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Logs;
