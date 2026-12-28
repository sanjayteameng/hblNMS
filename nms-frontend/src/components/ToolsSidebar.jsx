import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { API_BASE_URL } from '../config';

const ToolsSidebar = ({ isOpen, onClose, toolType, selectedNodeIp }) => {
  const [sidebarWidth, setSidebarWidth] = useState(400);
  const [fromIp, setFromIp] = useState('');
  const [toIp, setToIp] = useState('');
  const [ipAddress, setIpAddress] = useState('');
  const [count, setCount] = useState('');
  const [results, setResults] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [totalTasks, setTotalTasks] = useState(0);
  const [showResults, setShowResults] = useState(true);
  const [showTooltip, setShowTooltip] = useState('');
  const [error, setError] = useState('');
  const [fromIpError, setFromIpError] = useState('');
  const [toIpError, setToIpError] = useState('');
  const [ipAddressError, setIpAddressError] = useState('');
  const [stats, setStats] = useState({
    aliveCount: 0,
    deadCount: 0,
    avgLatency: 0,
  });
  const socketRef = useRef(null);
  const hasAutoPinged = useRef(false);
  const prevSelectedNodeIp = useRef(null);
  const isCancelled = useRef(false);

  const isValidIp = (ip) => {
    const ipRegex = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
    const match = ip.match(ipRegex);
    if (!match) return false;
    const octets = match.slice(1).map(Number);
    return octets.every((octet) => octet >= 0 && octet <= 255);
  };

  useEffect(() => {
    // Extract authToken from cookies
    const token = document.cookie.match(/authToken=([^;]+)/)?.[1];
    // console.log('Socket.IO token:', token || 'none');

    socketRef.current = io(API_BASE_URL, {
      withCredentials: true,
      auth: { token }, // Explicitly send token
    });

    socketRef.current.on('connect', () => {
      // console.log('Socket.IO connection established');
    });

    socketRef.current.on('disconnect', () => {
      // console.log('Socket.IO disconnected');
    });

    socketRef.current.on('icmpError', (error) => {
      // console.log('Socket.IO error:', error.message);
      setError(error.message);
      setIsProcessing(false);
      setProgress(0);
      if (error.message === 'Authentication required') {
        alert('Please log in to perform this action.');
      }
    });

    return () => {
      socketRef.current.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      if (isProcessing) {
        if (toolType === 'icmpScanner') {
          socketRef.current.emit('cancelIcmpScan');
        } else {
          socketRef.current.emit('cancelIcmpPing');
        }
        setIsProcessing(false);
        setProgress(0);
        setTotalTasks(0);
        setResults([]);
        isCancelled.current = false;
      }
      hasAutoPinged.current = false;
      prevSelectedNodeIp.current = null;
      setError('');
      setFromIpError('');
      setToIpError('');
      setIpAddressError('');
      return;
    }

    // console.log('Resetting states for tool:', toolType);
    setResults([]);
    setProgress(0);
    setTotalTasks(0);
    setIsProcessing(false);
    setError('');
    setFromIpError('');
    setToIpError('');
    setIpAddressError('');
    setFromIp('');
    setToIp('');
    setIpAddress('');
    setCount('');
    setStats({ aliveCount: 0, deadCount: 0, avgLatency: 0 });
    hasAutoPinged.current = false;
    prevSelectedNodeIp.current = null;
    isCancelled.current = false;
  }, [isOpen, toolType]);

  // New useEffect to update stats when results change and scan is complete
  useEffect(() => {
    if (toolType === 'icmpScanner' && !isProcessing && results.length > 0) {
      updateStats(results, true); // Recalculate deadCount when scan completes
    }
  }, [results, isProcessing, toolType]);

  useEffect(() => {
    if (!isOpen) return;

    const socket = socketRef.current;

    const handleIcmpScanBatchUpdate = (data) => {
      // console.log('Received icmpScanBatchUpdate:', data);
      if (Array.isArray(data)) {
        setResults((prev) => {
          const newResults = [
            ...prev,
            ...data.filter((result) => result.status === 'Alive'),
          ];
          updateStats(newResults, false);
          return newResults;
        });
        setProgress((prev) => {
          const completed = (prev * totalTasks) / 100 + data.length;
          return totalTasks > 0
            ? Math.min((completed / totalTasks) * 100, 100)
            : prev;
        });
      }
    };

    const handleIcmpScanComplete = () => {
      // console.log('Received icmpScanComplete');
      setIsProcessing(false);
      setProgress(100);
      setError('');
      // updateStats called via useEffect to ensure latest results
    };

    const handleIcmpPingUpdate = (data) => {
      // console.log('Received icmpPingUpdate:', data);
      if (data.message === 'Ping cancelled') {
        if (isCancelled.current) return;
        setResults((prev) => [
          ...prev,
          {
            ip: ipAddress,
            status: 'Cancelled',
            message: 'Ping operation Stopped',
          },
        ]);
        setIsProcessing(false);
        setProgress(0);
        updateStats(
          [...results, { ip: ipAddress, status: 'Cancelled' }],
          false,
        );
        isCancelled.current = true;
        return;
      }
      if (data.status === 'Alive' || data.status === 'Unreachable') {
        setResults((prev) => {
          const newResults = [...prev, { ...data, ip: ipAddress }];
          updateStats(newResults, false);
          setProgress((newResults.length / totalTasks) * 100);
          return newResults;
        });
      }
    };

    const handleIcmpScanUpdate = (data) => {
      // console.log('Received icmpScanUpdate:', data);
      if (data.message === 'Scan cancelled') {
        setResults((prev) => {
          const newResults = [
            ...prev,
            { ip: 'N/A', status: 'Cancelled', message: 'Scanner Stopped' },
          ];
          updateStats(newResults, true); // Ensure deadCount updates
          return newResults;
        });
        setIsProcessing(false);
        setProgress(0);
      }
    };

    const handleIcmpPingComplete = () => {
      // console.log('Received icmpPingComplete');
      setIsProcessing(false);
      setProgress(100);
      setError('');
      isCancelled.current = false;
    };

    const handleIcmpError = (error) => {
      // console.log('Received icmpError:', error);
      setResults((prev) => {
        const newResults = [...prev, { ip: 'Error', status: error.message }];
        updateStats(newResults, toolType === 'icmpScanner');
        return newResults;
      });
      setIsProcessing(false);
      setProgress(0);
      setError(error.message);
      isCancelled.current = false;
    };

    if (toolType === 'icmpScanner') {
      socket.on('icmpScanBatchUpdate', handleIcmpScanBatchUpdate);
      socket.on('icmpScanComplete', handleIcmpScanComplete);
      socket.on('icmpScanUpdate', handleIcmpScanUpdate);
    } else if (toolType === 'icmpPing') {
      socket.on('icmpPingUpdate', handleIcmpPingUpdate);
      socket.on('icmpPingComplete', handleIcmpPingComplete);
    }
    socket.on('icmpError', handleIcmpError);

    const hasIpChanged =
      JSON.stringify(selectedNodeIp) !==
      JSON.stringify(prevSelectedNodeIp.current);

    if (
      isOpen &&
      toolType === 'icmpPing' &&
      selectedNodeIp &&
      typeof selectedNodeIp === 'object' &&
      selectedNodeIp.ip &&
      isValidIp(selectedNodeIp.ip) &&
      selectedNodeIp.autoPing &&
      (!hasAutoPinged.current || hasIpChanged)
    ) {
      setIpAddress(selectedNodeIp.ip);
      if (!count) {
        setCount('4'); // Set default count only if empty
      }
      setError('');
      setIpAddressError('');
      setIsProcessing(true); // Ensure Stop button is shown
      setResults([]);
      setProgress(0);
      setTotalTasks(parseInt(count) || 4);
      socketRef.current.emit('startIcmpPing', {
        ipAddress: selectedNodeIp.ip,
        count: parseInt(count) || 4,
      });
      hasAutoPinged.current = true;
      prevSelectedNodeIp.current = selectedNodeIp;
      isCancelled.current = false;
    } else if (
      toolType === 'icmpPing' &&
      selectedNodeIp &&
      typeof selectedNodeIp === 'object' &&
      selectedNodeIp.ip &&
      hasIpChanged
    ) {
      setIpAddress(selectedNodeIp.ip);
      setIpAddressError(
        isValidIp(selectedNodeIp.ip) ? '' : 'Invalid IP address',
      );
      setError('');
      prevSelectedNodeIp.current = selectedNodeIp;
    }

    return () => {
      socket.off('icmpScanBatchUpdate', handleIcmpScanBatchUpdate);
      socket.off('icmpScanComplete', handleIcmpScanComplete);
      socket.off('icmpScanUpdate', handleIcmpScanUpdate);
      socket.off('icmpPingUpdate', handleIcmpPingUpdate);
      socket.off('icmpPingComplete', handleIcmpPingComplete);
      socket.off('icmpError', handleIcmpError);
    };
  }, [isOpen, toolType, selectedNodeIp, totalTasks, results, count]);

  const updateStats = (resultsList, updateDeadCount = false) => {
    const aliveResults = resultsList.filter((r) => r.status === 'Alive');
    const errorResults = resultsList.filter(
      (r) => r.status === 'Error' || r.status === 'Cancelled',
    );
    const totalLatency = aliveResults.reduce(
      (sum, result) => sum + (result.latency || 0),
      0,
    );

    let deadCount = stats.deadCount;
    if (updateDeadCount && toolType === 'icmpScanner') {
      deadCount = totalTasks - aliveResults.length - errorResults.length;
      deadCount = Math.max(0, deadCount);
    }

    setStats({
      aliveCount: aliveResults.length,
      deadCount,
      avgLatency:
        aliveResults.length > 0
          ? Math.round(totalLatency / aliveResults.length)
          : 0,
    });
  };

  const calculateIpRangeSize = (from, to) => {
    const fromParts = from.split('.').map(Number);
    const toParts = to.split('.').map(Number);
    let total = 0;
    for (let i = 0; i < 4; i++) {
      total += (toParts[i] - fromParts[i]) * Math.pow(256, 3 - i);
    }
    return total + 1;
  };

  const handleScan = () => {
    if (
      fromIp &&
      toIp &&
      isValidIp(fromIp) &&
      isValidIp(toIp) &&
      !isProcessing
    ) {
      // console.log('Starting ICMP Scan:', { fromIp, toIp });
      setResults([]);
      setIsProcessing(true);
      setProgress(0);
      setError('');
      setFromIpError('');
      setToIpError('');
      setStats({ aliveCount: 0, deadCount: 0, avgLatency: 0 });
      const rangeSize = calculateIpRangeSize(fromIp, toIp);
      setTotalTasks(rangeSize);
      socketRef.current.emit('startIcmpScan', { fromIp, toIp });
    } else {
      setFromIpError(fromIp && !isValidIp(fromIp) ? 'Invalid IP address' : '');
      setToIpError(toIp && !isValidIp(toIp) ? 'Invalid IP address' : '');
      setError(
        !fromIp || !toIp
          ? 'Please enter both From and To IP addresses'
          : 'Invalid IP address format',
      );
    }
  };

  const handlePing = () => {
    const parsedCount = parseInt(count);
    if (
      ipAddress &&
      isValidIp(ipAddress) &&
      count &&
      parsedCount >= 1 &&
      parsedCount <= 20 &&
      !isProcessing
    ) {
      // console.log('Starting ICMP Ping:', { ipAddress, count });
      setResults([]);
      setIsProcessing(true);
      setProgress(0);
      setError('');
      setIpAddressError('');
      setStats({ aliveCount: 0, deadCount: 0, avgLatency: 0 });
      setTotalTasks(parsedCount);
      socketRef.current.emit('startIcmpPing', {
        ipAddress,
        count: parsedCount,
      });
      isCancelled.current = false;
    } else {
      setIpAddressError(
        ipAddress && !isValidIp(ipAddress) ? 'Invalid IP address' : '',
      );
      setError(
        !ipAddress
          ? 'Please enter an IP address'
          : !count
            ? 'Please enter a count'
            : parsedCount < 1 || parsedCount > 20
              ? 'Count must be between 1 and 20'
              : 'Invalid IP address format',
      );
    }
  };

  const handleStopScan = () => {
    if (toolType === 'icmpScanner') {
      socketRef.current.emit('cancelIcmpScan');
      setResults((prev) => {
        const newResults = [
          ...prev,
          { ip: 'N/A', status: 'Cancelled', message: 'Scanner Stopped' },
        ];
        updateStats(newResults, true); // Ensure deadCount updates
        return newResults;
      });
    } else {
      socketRef.current.emit('cancelIcmpPing');
      setResults((prev) => {
        const newResults = [
          ...prev,
          {
            ip: ipAddress || 'N/A',
            status: 'Cancelled',
            message: 'Ping operation Stopped',
          },
        ];
        updateStats(newResults, false);
        return newResults;
      });
      isCancelled.current = true;
    }
    setIsProcessing(false);
    setProgress(0);
    setError('');
  };

  const handleClose = () => {
    if (isProcessing) {
      if (toolType === 'icmpScanner') {
        socketRef.current.emit('cancelIcmpScan');
      } else {
        socketRef.current.emit('cancelIcmpPing');
      }
    }
    setFromIp('');
    setToIp('');
    setIpAddress('');
    setCount(''); // Reset to empty
    setResults([]);
    setIsProcessing(false);
    setProgress(0);
    setTotalTasks(0);
    setError('');
    setFromIpError('');
    setToIpError('');
    setIpAddressError('');
    setStats({ aliveCount: 0, deadCount: 0, avgLatency: 0 });
    hasAutoPinged.current = false;
    prevSelectedNodeIp.current = null;
    isCancelled.current = false;
    onClose();
  };

  const filteredResults =
    toolType === 'icmpScanner'
      ? results.filter(
          (result) =>
            result.status === 'Alive' || result.status === 'Cancelled',
        )
      : results.filter(
          (result) =>
            result.status === 'Alive' ||
            result.status === 'Unreachable' ||
            result.status === 'Cancelled',
        );

  if (!isOpen) return null;

  return (
    <div
      className="fixed right-0 bg-gray-50 shadow-xl transition-transform duration-300 z-20 overflow-hidden text-gray-800 flex flex-col"
      style={{
        width: `${sidebarWidth}px`,
        top: '50px',
        height: 'calc(100vh - 50px)',
      }}
    >
      {/* Header */}
      <div className="flex justify-between items-center p-2 bg-gradient-to-r from-[#003B44] to-[#0A5764] text-white ">
        <div className="flex items-center">

          <h2 className="font-bold text-sm ">
            {toolType === 'icmpScanner'
              ? 'Network IP Scanner'
              : 'ICMP Ping Tool'}
          </h2>
        </div>
        <button
          onClick={handleClose}
          className="bg-red-600 hover:bg-red-700 text-white font-bold rounded-full w-7 h-7 flex items-center justify-center"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-4 w-4"
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 011.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
              clipRule="evenodd"
            />
          </svg>
        </button>
      </div>

      {/* Content */}
      <div className="p-4 flex-1 overflow-y-auto">

        {/* Input Fields */}
        <div className="bg-white p-4 rounded-lg shadow mb-4">
          {toolType === 'icmpScanner' ? (
            <>
              <div className="flex items-center mb-3">
                <label className="w-1/3 text-sm font-medium text-gray-700">
                  From IP:
                </label>
                <input
                  type="text"
                  value={fromIp}
                  onChange={(e) => {
                    const value = e.target.value;
                    setFromIp(value);
                    setFromIpError(
                      value && !isValidIp(value) ? 'Invalid IP address' : '',
                    );
                  }}
                  className="w-2/3 border border-gray-300 p-2 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                  disabled={isProcessing}
                  placeholder="e.g., 192.168.1.1"
                  onMouseEnter={() => setShowTooltip('fromIp')}
                  onMouseLeave={() => setShowTooltip('')}
                />
              </div>
              {fromIpError && (
                <div className="text-red-500 text-xs mb-3 ml-[33.33%]">
                  {fromIpError}
                </div>
              )}
              <div className="flex items-center mb-3">
                <label className="w-1/3 text-sm font-medium text-gray-700">
                  To IP:
                </label>
                <input
                  type="text"
                  value={toIp}
                  onChange={(e) => {
                    const value = e.target.value;
                    setToIp(value);
                    setToIpError(
                      value && !isValidIp(value) ? 'Invalid IP address' : '',
                    );
                  }}
                  className="w-2/3 border border-gray-300 p-2 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                  disabled={isProcessing}
                  placeholder="e.g., 192.168.1.254"
                  onMouseEnter={() => setShowTooltip('toIp')}
                  onMouseLeave={() => setShowTooltip('')}
                />
              </div>
              {toIpError && (
                <div className="text-red-500 text-xs mb-3 ml-[33.33%]">
                  {toIpError}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center mb-3">
                <label className="w-1/3 text-sm font-medium text-gray-700">
                  IP Address:
                </label>
                <input
                  type="text"
                  value={ipAddress}
                  onChange={(e) => {
                    const value = e.target.value;
                    setIpAddress(value);
                    setIpAddressError(
                      value && !isValidIp(value) ? 'Invalid IP address' : '',
                    );
                  }}
                  className="w-2/3 border border-gray-300 p-2 rounded-md focus:ring-blue-500 focus:border-blue-500"
                  disabled={isProcessing}
                  placeholder="e.g., 192.168.1.1"
                  onMouseEnter={() => setShowTooltip('ipAddress')}
                  onMouseLeave={() => setShowTooltip('')}
                />
              </div>
              {ipAddressError && (
                <div className="text-red-500 text-xs mb-3 ml-[33.33%]">
                  {ipAddressError}
                </div>
              )}
              <div className="flex items-center mb-3">
                <label className="w-1/3 text-sm font-medium text-gray-700">
                  Count:
                </label>
                <input
                  type="number"
                  value={count}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value === '' || /^[1-9]\d*$/.test(value)) {
                      const parsedValue = parseInt(value);
                      setCount(value);
                      setError(
                        value && (parsedValue < 1 || parsedValue > 20)
                          ? 'Count must be between 1 and 20'
                          : '',
                      );
                    }
                  }}
                  className="w-2/3 border border-gray-300 p-2 rounded-md focus:ring-blue-500 focus:border-blue-500"
                  min="1"
                  max="20"
                  disabled={false}
                  onMouseEnter={() => setShowTooltip('count')}
                  onMouseLeave={() => setShowTooltip('')}
                />
              </div>
              {error &&
                count &&
                (parseInt(count) < 1 || parseInt(count) > 20) && (
                  <div className="text-red-500 text-xs mb-3 ml-[33.33%]">
                    {error}
                  </div>
                )}
            </>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-2 mt-4">
            {!isProcessing ? (
              <button
                onClick={toolType === 'icmpScanner' ? handleScan : handlePing}
                disabled={
                  toolType === 'icmpScanner'
                    ? !fromIp || !toIp || fromIpError || toIpError
                    : !ipAddress ||
                      !count ||
                      parseInt(count) < 1 ||
                      parseInt(count) > 20 ||
                      ipAddressError
                }
                className={`px-4 py-2 rounded-md flex items-center justify-center ${
                  toolType === 'icmpScanner'
                    ? !fromIp || !toIp || fromIpError || toIpError
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      : 'bg-blue-600 text-white font-semibold hover:bg-blue-700'
                    : !ipAddress ||
                        !count ||
                        parseInt(count) < 1 ||
                        parseInt(count) > 20 ||
                        ipAddressError
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      : 'bg-green-600 text-white font-semibold hover:bg-green-700'
                }`}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5 mr-1"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V7z"
                    clipRule="evenodd"
                  />
                </svg>
                {toolType === 'icmpScanner' ? 'Start Scan' : 'Start Ping'}
              </button>
            ) : (
              <button
                onClick={handleStopScan}
                className="bg-red-600 hover:bg-red-700 text-white font-semibold px-4 py-2 rounded-md flex items-center"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5 mr-1"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 00-1 1v4a1 1 0 001 1h4a1 1 0 001-1V8a1 1 0 00-1-1H8z"
                    clipRule="evenodd"
                  />
                </svg>
                Stop
              </button>
            )}
            <button
              onClick={handleClose}
              className="bg-red-600 hover:bg-red-700 text-white font-semibold px-4 py-2 rounded-md flex items-center"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-5 w-5 mr-1"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 011.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
              Close
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        {isProcessing && (
          <div className="mb-4 bg-white p-4 rounded-lg shadow-md">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold text-gray-700">
                Progress
              </span>
              <span className="text-sm font-medium text-gray-600">
                {Math.round(progress)}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2.5">
              <div
                className="bg-blue-600 h-2.5 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              ></div>
            </div>
            <div className="text-xs text-gray-500 mt-2">
              {toolType === 'icmpScanner'
                ? `Scanned: ${Math.round((progress * totalTasks) / 100)} / ${totalTasks}`
                : `Pings: ${Math.round((progress * totalTasks) / 100)} / ${totalTasks}`}
            </div>
          </div>
        )}

        {/* Statistics */}
        {results.length > 0 && (
          <div className="mb-4 bg-white p-4 rounded-lg shadow-md">
            <div
              className={`grid ${toolType === 'icmpScanner' ? 'grid-cols-3' : 'grid-cols-2'} gap-4`}
            >
              <div className="bg-blue-50 p-3 rounded text-center">
                <div className="text-gray-600 text-sm font-semibold">
                  Active
                </div>
                <div className="text-blue-600 font-bold text-lg">
                  {stats.aliveCount}
                </div>
              </div>
              {toolType === 'icmpScanner' && (
                <div className="bg-red-50 p-3 rounded text-center">
                  <div className="text-gray-600 text-sm font-semibold">
                    Inactive
                  </div>
                  <div className="text-red-600 font-bold text-lg">
                    {stats.deadCount >= 0
                      ? stats.deadCount
                      : totalTasks - stats.aliveCount}
                  </div>
                </div>
              )}
              <div className="bg-green-50 p-3 rounded text-center">
                <div className="text-gray-600 text-sm font-semibold">
                  Avg Latency
                </div>
                <div className="text-green-600 font-bold text-lg">
                  {stats.avgLatency}ms
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Results Section */}
        <div className="bg-white p-4 rounded-lg shadow-md">
          <div
            className="flex items-center cursor-pointer mb-2"
            onClick={() => setShowResults(!showResults)}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className={`h-5 w-5 transition-transform ${showResults ? '' : 'rotate-180'}`}
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
            <h3 className="font-semibold text-lg text-gray-800 ml-2">
              Results
            </h3>
            <span className="text-sm text-gray-500 ml-2">
              ({filteredResults.length})
            </span>
          </div>

          {showResults && (
            <div className="max-h-80 overflow-y-auto border border-gray-200 rounded-lg">
              {filteredResults.length === 0 && isProcessing && (
                <div className="text-sm text-center p-4 text-gray-500">
                  {toolType === 'icmpScanner' ? 'Scanning...' : 'Pinging...'}
                </div>
              )}
              {filteredResults.length === 0 && !isProcessing && (
                <div className="text-sm text-center p-4 text-gray-500">
                  {toolType === 'icmpScanner'
                    ? 'No live IPs found'
                    : 'No results found'}
                </div>
              )}
              {filteredResults.map((result, index) => (
                <div
                  key={index}
                  className={`p-3 text-sm flex justify-between items-center border-b border-gray-200 last:border-none ${
                    result.status === 'Alive' ? 'bg-green-50' : 'bg-red-50'
                  }`}
                >
                  <div className="font-mono text-gray-700">
                    {result.ip || ipAddress || 'N/A'}
                  </div>
                  <div className="flex items-center space-x-2">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-semibold ${
                        result.status === 'Alive'
                          ? 'bg-green-600 text-white'
                          : 'bg-red-600 text-white'
                      }`}
                    >
                      {result.message || result.status}
                    </span>
                    {result.status === 'Alive' && (
                      <span className="text-xs font-medium text-gray-600">
                        {result.latency !== undefined
                          ? `${result.latency}ms`
                          : 'N/A'}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Resize Handle */}
      <div
        className="absolute left-0 top-0 h-full w-2 bg-gray-300 cursor-ew-resize"
        onMouseDown={(e) => {
          e.preventDefault();
          const startX = e.clientX;
          const startWidth = sidebarWidth;

          const onMouseMove = (event) => {
            const newWidth = Math.max(
              300,
              startWidth - (event.clientX - startX),
            );
            setSidebarWidth(newWidth);
          };

          const onMouseUp = () => {
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
          };

          document.addEventListener('mousemove', onMouseMove);
          document.addEventListener('mouseup', onMouseUp);
        }}
      />
    </div>
  );
};

export default ToolsSidebar;
