import React, { useEffect, useState, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { saveAs } from 'file-saver';
import { toast } from 'react-toastify';
import { API_BASE_URL } from '../config';
import {
  Filter,
  Calendar,
  Download,
  Power,
  X,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Clock,
  User,
  Activity,
  MapPin,
  TrendingUp,
  ChevronDown,
  ChevronUp,
  FileText,
  Monitor,
  Server,
  PlusCircle,
  Lock,
  UserPlus,
  Shield,
  UserX,
  Archive,
  Terminal,
  Settings,
  Wifi,
  WifiOff,
  Save,
  Edit,
  Trash2,
  Map,
  Layers,
  Cpu,
  Eye,
  RefreshCw,
} from 'lucide-react';

// CSS for table row animation
const styles = `
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
.animate-row {
  animation: fadeIn 0.3s ease-out forwards;
}
`;

const UserActivityLog = ({ userName }) => {
  const [logs, setLogs] = useState([]);
  const [actionTypeFilter, setActionTypeFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedLog, setSelectedLog] = useState(null);
  const [showFilters, setShowFilters] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const logsPerPage = 100;
  const [sortConfig, setSortConfig] = useState({
    key: 'timestamp',
    direction: 'desc',
  });
  const [stats, setStats] = useState({
    total: 0,
    today: 0,
    thisWeek: 0,
    thisMonth: 0,
  });
  const [timeRange, setTimeRange] = useState('');
  const [tempStartDate, setTempStartDate] = useState('');
  const [tempEndDate, setTempEndDate] = useState('');
  const [tempActionTypeFilter, setTempActionTypeFilter] = useState('');
  const [tempTimeRange, setTempTimeRange] = useState('');
  const [serverPage, setServerPage] = useState(1);
  const [totalServerPages, setTotalServerPages] = useState(1);
  const [columnWidths, setColumnWidths] = useState({
    action_type: '25%',
    username: '20%',
    ip_address: '20%',
    timestamp: '25%',
    details: '15%',
  });
  const [isResizing, setIsResizing] = useState(null);
  const resizeRef = useRef({ column: null, startX: 0, startWidth: 0 });
  const navigate = useNavigate();

  // Inject CSS styles for animation
  useEffect(() => {
    const styleSheet = document.createElement('style');
    styleSheet.textContent = styles;
    document.head.appendChild(styleSheet);
    return () => document.head.removeChild(styleSheet);
  }, []);

  // Handle column resizing
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (isResizing) {
        const deltaX = e.clientX - resizeRef.current.startX;
        const tableWidth = resizeRef.current.column.parentElement.offsetWidth;
        const newWidthPx = Math.max(50, resizeRef.current.startWidth + deltaX);
        const newPercentage = `${(newWidthPx / tableWidth) * 100}%`;
        setColumnWidths((prev) => ({ ...prev, [isResizing]: newPercentage }));
      }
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

  const startResizing = (e, columnKey) => {
    e.preventDefault();
    const columnElement = e.target.parentElement;
    const startWidth = columnElement.offsetWidth;
    setIsResizing(columnKey);
    resizeRef.current = {
      column: columnElement,
      startX: e.clientX,
      startWidth,
    };
  };

  // Compute whether Apply button should be disabled
  const isApplyDisabled = useMemo(() => {
    return (
      !tempActionTypeFilter && !tempStartDate && !tempEndDate && !tempTimeRange
    );
  }, [tempActionTypeFilter, tempStartDate, tempEndDate, tempTimeRange]);

  const parseDetails = (details) => {
    try {
      let parsed = details;
      if (typeof parsed === 'string') {
        parsed = JSON.parse(parsed);
        if (typeof parsed === 'string') {
          parsed = JSON.parse(parsed);
        }
      }
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        !Array.isArray(parsed)
      ) {
        return parsed;
      }
      return {};
    } catch (err) {
      console.warn('Failed to parse details:', err.message, details);
      return {};
    }
  };

  const fetchWithRetry = async (url, options, retries = 3, delay = 1000) => {
    for (let i = 0; i < retries; i++) {
      try {
        const response = await fetch(url, options);
        if (response.status === 401 || response.status === 403) {
          toast.error(
            'Session expired or unauthorized access. Redirecting to login.',
          );
          navigate('/login?sessionExpired=true');
          return null;
        }
        if (!response.ok) {
          throw new Error(`HTTP error ${response.status}`);
        }
        return response;
      } catch (error) {
        if (i < retries - 1) {
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw error;
      }
    }
  };

  const fetchLogs = async (page = 1, filters = {}) => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams();
      const {
        actionType = actionTypeFilter,
        startDate: filterStartDate = startDate,
        endDate: filterEndDate = endDate,
        timeRange: filterTimeRange = timeRange,
      } = filters;

      let effectiveStartDate = filterStartDate;
      let effectiveEndDate = filterEndDate;

      if (effectiveStartDate) {
        params.append('startDate', effectiveStartDate);
      }
      if (effectiveEndDate) {
        params.append('endDate', effectiveEndDate);
      } else if (filterTimeRange && filterTimeRange !== 'all') {
        const now = new Date();
        let rangeStart;
        switch (filterTimeRange) {
          case 'today':
            rangeStart = new Date(
              now.getFullYear(),
              now.getMonth(),
              now.getDate(),
            );
            params.append('startDate', rangeStart.toISOString().split('T')[0]);
            params.append('endDate', now.toISOString().split('T')[0]);
            break;
          case 'week':
            rangeStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
            params.append('startDate', rangeStart.toISOString().split('T')[0]);
            params.append('endDate', now.toISOString().split('T')[0]);
            break;
          case 'month':
            rangeStart = new Date(now.getFullYear(), now.getMonth(), 1);
            params.append('startDate', rangeStart.toISOString().split('T')[0]);
            params.append('endDate', now.toISOString().split('T')[0]);
            break;
        }
      }

      if (actionType) {
        params.append('actionType', actionType);
      }
      params.append('page', page);
      params.append('pageSize', logsPerPage);
      params.append('sort', 'timestamp');
      params.append('order', 'desc');

      const url = `${API_BASE_URL}/api/user-activity-logs?${params.toString()}`;
      const response = await fetchWithRetry(url, { credentials: 'include' });
      if (!response) return;

      const data = await response.json();
      const logsData = Array.isArray(data.logs) ? data.logs : [];
      setLogs(logsData);
      setTotalServerPages(data.totalPages || 1);
      setServerPage(page);
      setStats({
        total: data.total || 0,
        today: data.todayCount || 0,
        thisWeek: data.weekCount || 0,
        thisMonth: data.monthCount || 0,
      });
      setRefreshKey((prev) => prev + 1);
      if (logsData.length > 0) {
        toast.success(
          `Loaded ${logsData.length} activity logs for page ${page}`,
        );
      } else {
        toast.warn('No logs found for the selected filters');
      }
    } catch (error) {
      console.error('Failed to load activity logs:', error.message);
      toast.error('Failed to load activity logs');
    } finally {
      setIsLoading(false);
    }
  };

  const formatDateForPicker = (date) => {
    const localDate = new Date(date);
    const year = localDate.getFullYear();
    const month = String(localDate.getMonth() + 1).padStart(2, '0');
    const day = String(localDate.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const handleTimeRangeSelect = (range) => {
    let start = null;
    let end = null;
    const today = new Date();

    if (range) {
      switch (range) {
        case 'today':
          start = new Date(
            today.getFullYear(),
            today.getMonth(),
            today.getDate(),
          );
          end = new Date(
            today.getFullYear(),
            today.getMonth(),
            today.getDate(),
          );
          break;
        case 'week':
          start = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
          end = new Date(
            today.getFullYear(),
            today.getMonth(),
            today.getDate(),
          );
          break;
        case 'month':
          start = new Date(today.getFullYear(), today.getMonth(), 1);
          end = new Date(
            today.getFullYear(),
            today.getMonth(),
            today.getDate(),
          );
          break;
        default:
          break;
      }
    }

    setTempTimeRange(range);
    setTempStartDate(start ? formatDateForPicker(start) : '');
    setTempEndDate(end ? formatDateForPicker(end) : '');
    setStartDate(start ? formatDateForPicker(start) : '');
    setEndDate(end ? formatDateForPicker(end) : '');
    setTimeRange(range);
    setServerPage(1);
  };

  const applyFilters = async () => {
    if (tempStartDate && tempEndDate && tempStartDate > tempEndDate) {
      toast.warn('Start date cannot be after end date');
      return;
    }

    if (tempActionTypeFilter && (!tempStartDate || !tempEndDate)) {
      toast.warn('Please select from and to dates to show data');
      return;
    }

    if (
      !tempActionTypeFilter &&
      !tempStartDate &&
      !tempEndDate &&
      !tempTimeRange
    ) {
      toast.warn('Please apply at least one filter to load data');
      return;
    }

    const effectiveTimeRange =
      tempStartDate || tempEndDate ? 'all' : tempTimeRange || '';
    setActionTypeFilter(tempActionTypeFilter);
    setStartDate(tempStartDate);
    setEndDate(tempEndDate);
    setTimeRange(effectiveTimeRange);
    setServerPage(1);

    await fetchLogs(1, {
      actionType: tempActionTypeFilter,
      startDate: tempStartDate,
      endDate: tempEndDate,
      timeRange: effectiveTimeRange,
    });
  };

  const clearFilters = () => {
    setTempActionTypeFilter('');
    setTempStartDate('');
    setTempEndDate('');
    setTempTimeRange('');
    setActionTypeFilter('');
    setStartDate('');
    setEndDate('');
    setTimeRange('');
    setLogs([]);
    setStats({ total: 0, today: 0, thisWeek: 0, thisMonth: 0 });
    setServerPage(1);
    setTotalServerPages(1);
    toast.success('Filters cleared');
  };

  const filteredLogsMemo = useMemo(() => {
    let filtered = [...logs];
    filtered.sort((a, b) => {
      if (sortConfig.key === 'timestamp') {
        const aDate = new Date(a.timestamp);
        const bDate = new Date(b.timestamp);
        return sortConfig.direction === 'asc' ? aDate - bDate : bDate - aDate;
      } else {
        const aVal = a[sortConfig.key] || '';
        const bVal = b[sortConfig.key] || '';
        return sortConfig.direction === 'asc'
          ? aVal > bVal
            ? 1
            : -1
          : aVal < bVal
            ? 1
            : -1;
      }
    });
    return filtered;
  }, [logs, sortConfig]);

  const handleSort = (key) => {
    setSortConfig({
      key,
      direction:
        sortConfig.key === key && sortConfig.direction === 'asc'
          ? 'desc'
          : 'asc',
    });
  };

  const exportLogs = async (format = 'csv') => {
    if (format !== 'csv') {
      toast.warn('Only CSV export is supported');
      return;
    }

    try {
      setIsLoading(true);
      const params = new URLSearchParams();
      if (startDate) {
        params.append('startDate', startDate);
      }
      if (endDate) {
        params.append('endDate', endDate);
      } else if (timeRange && timeRange !== 'all') {
        const now = new Date();
        let rangeStart;
        switch (timeRange) {
          case 'today':
            rangeStart = new Date(
              now.getFullYear(),
              now.getMonth(),
              now.getDate(),
            );
            params.append('startDate', rangeStart.toISOString().split('T')[0]);
            params.append('endDate', now.toISOString().split('T')[0]);
            break;
          case 'week':
            rangeStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
            params.append('startDate', rangeStart.toISOString().split('T')[0]);
            params.append('endDate', now.toISOString().split('T')[0]);
            break;
          case 'month':
            rangeStart = new Date(now.getFullYear(), now.getMonth(), 1);
            params.append('startDate', rangeStart.toISOString().split('T')[0]);
            params.append('endDate', now.toISOString().split('T')[0]);
            break;
        }
      }
      if (actionTypeFilter) {
        params.append('actionType', actionTypeFilter);
      }
      params.append('page', serverPage);
      params.append('pageSize', logsPerPage);

      const url = `${API_BASE_URL}/api/user-activity-logs/export?${params.toString()}`;
      const response = await fetchWithRetry(url, { credentials: 'include' });
      if (!response) return;

      const data = await response.json();
      const logsData = Array.isArray(data.logs) ? data.logs : [];

      if (logsData.length === 0) {
        toast.warn('No logs available to export');
        return;
      }

      const headers = ['Action Type,Username,IP Address,Timestamp,Details'];
      const rows = logsData.map((log) => {
        let details = '';
        try {
          details = JSON.stringify(parseDetails(log.details));
        } catch (error) {
          details = log.details || '';
        }
        return [
          log.action_type,
          log.username,
          log.ip_address,
          log.timestamp,
          `"${details.replace(/"/g, '""')}"`,
        ].join(',');
      });
      const csvData = [headers, ...rows].join('\n');
      const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
      saveAs(
        blob,
        `activity-logs-${new Date().toISOString().split('T')[0]}.csv`,
      );
      toast.success(`Exported ${logsData.length} logs as CSV`);
    } catch (error) {
      console.error('Failed to export logs:', error.message);
      toast.error('Failed to export logs');
    } finally {
      setIsLoading(false);
    }
  };

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };
  const formatKey = (key) => {
    return key
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
  };

  const getActionType = (actionType) => {
    const actionTypes = {
      LOGIN_SUCCESS: {
        color: 'bg-green-100 text-green-800 border-green-200',
        icon: User,
      },
      LOGOUT_SUCCESS: {
        color: 'bg-gray-100 text-gray-800 border-gray-200',
        icon: Power,
      },
      LOGIN_INVALID_USER: {
        color: 'bg-red-100 text-red-800 border-red-200',
        icon: User,
      },
      LOGIN_PASSWORD_MISMATCH: {
        color: 'bg-red-100 text-red-800 border-red-200',
        icon: Lock,
      },
      FORCE_LOGIN: {
        color: 'bg-yellow-100 text-yellow-800 border-yellow-200',
        icon: User,
      },
      CREATE_NODE: {
        color: 'bg-cyan-100 text-blue-800 border-blue-200',
        icon: PlusCircle,
      },
      UPDATE_NODE: {
        color: 'bg-blue-100 text-blue-800 border-blue-200',
        icon: Edit,
      },
      DELETE_NODE: {
        color: 'bg-red-100 text-red-800 border-red-200',
        icon: Trash2,
      },
      FORCE_DELETE_NODE: {
        color: 'bg-red-100 text-red-800 border-red-200',
        icon: Trash2,
      },
      CREATE_LOCATION: {
        color: 'bg-teal-100 text-teal-800 border-teal-200',
        icon: MapPin,
      },
      DELETE_LOCATION: {
        color: 'bg-red-100 text-red-800 border-red-200',
        icon: MapPin,
      },
      REGISTER_USER: {
        color: 'bg-indigo-100 text-indigo-800 border-indigo-200',
        icon: UserPlus,
      },
      UPDATE_PRIVILEGE: {
        color: 'bg-purple-100 text-purple-800 border-purple-200',
        icon: Shield,
      },
      TOGGLE_USER_ACTIVE: {
        color: 'bg-orange-100 text-orange-800 border-orange-200',
        icon: Power,
      },
      DELETE_USER: {
        color: 'bg-red-100 text-red-800 border-red-200',
        icon: UserX,
      },
      RESET_USER_CREDENTIALS: {
        color: 'bg-yellow-100 text-yellow-800 border-yellow-200',
        icon: RefreshCw,
      },
      ALARM_DELETE: {
        color: 'bg-red-100 text-red-800 border-red-200',
        icon: AlertCircle,
      },
      ARCHIVE_ALARM_DELETE: {
        color: 'bg-red-100 text-red-800 border-red-200',
        icon: Archive,
      },
      ALARM_EXPORT: {
        color: 'bg-green-100 text-green-800 border-green-200',
        icon: Download,
      },
      ALARM_EXPORT_FAILED: {
        color: 'bg-red-100 text-red-800 border-red-200',
        icon: Download,
      },
      ARCHIVE_ALARM_EXPORT: {
        color: 'bg-green-100 text-green-800 border-green-200',
        icon: Download,
      },
      ARCHIVE_ALARM_EXPORT_EMPTY: {
        color: 'bg-yellow-100 text-yellow-800 border-yellow-200',
        icon: Download,
      },
      ARCHIVE_ALARM_EXPORT_FAILED: {
        color: 'bg-red-100 text-red-800 border-red-200',
        icon: Download,
      },
      USER_ACTIVITY_LOG_EXPORT: {
        color: 'bg-green-100 text-green-800 border-green-200',
        icon: Download,
      },
      USER_ACTIVITY_LOG_EXPORT_FAILED: {
        color: 'bg-red-100 text-red-800 border-red-200',
        icon: Download,
      },
      TELNET_ACCESS: {
        color: 'bg-purple-100 text-purple-800 border-purple-200',
        icon: Terminal,
      },
      RASTA_RESET_Success: {
        color: 'bg-green-100 text-green-800 border-green-200',
        icon: RefreshCw,
      },
      RASTA_RESET_Failed: {
        color: 'bg-red-100 text-red-800 border-red-200',
        icon: RefreshCw,
      },
      START_ICMP_SCAN: {
        color: 'bg-cyan-100 text-blue-800 border-blue-200',
        icon: Wifi,
      },
      CANCEL_ICMP_SCAN: {
        color: 'bg-gray-100 text-gray-800 border-gray-200',
        icon: WifiOff,
      },
      OPEN_CLIENT_CONFIG: {
        color: 'bg-indigo-100 text-indigo-800 border-indigo-200',
        icon: Settings,
      },
      OPEN_CONFIG_MAPPING_FU: {
        color: 'bg-blue-100 text-blue-800 border-blue-200',
        icon: Map,
      },
      OPEN_CONFIG_MAPPING_CU: {
        color: 'bg-blue-100 text-blue-800 border-blue-200',
        icon: Map,
      },
      OPEN_SLOT_INFO_FU: {
        color: 'bg-green-100 text-green-800 border-green-200',
        icon: Layers,
      },
      OPEN_SLOT_INFO_CU: {
        color: 'bg-green-100 text-green-800 border-green-200',
        icon: Layers,
      },
      OPEN_IO_MAPPING_FU: {
        color: 'bg-teal-100 text-teal-800 border-teal-200',
        icon: Cpu,
      },
      OPEN_IO_MAPPING_CU: {
        color: 'bg-teal-100 text-teal-800 border-teal-200',
        icon: Cpu,
      },
      OPEN_RASTA: {
        color: 'bg-purple-100 text-purple-800 border-purple-200',
        icon: Activity,
      },
      OPEN_VIEWMAPPED_CONFIG_FU: {
        color: 'bg-indigo-100 text-indigo-800 border-indigo-200',
        icon: Map,
      },
      OPEN_VIEWMAPPED_CONFIG_CU: {
        color: 'bg-indigo-100 text-indigo-800 border-indigo-200',
        icon: Map,
      },
      OPEN_ASPECT_STATUS_FU: {
        color: 'bg-cyan-100 text-cyan-800 border-cyan-200',
        icon: Eye,
      },
      OPEN_ASPECT_STATUS_CU: {
        color: 'bg-cyan-100 text-cyan-800 border-cyan-200',
        icon: Eye,
      },
      RESET_Node: {
        color: 'bg-orange-100 text-orange-800 border-orange-200',
        icon: RefreshCw,
      },
      SAVE_CONFIG_REQUEST: {
        color: 'bg-green-100 text-green-800 border-green-200',
        icon: Save,
      },
      UPDATE_Client_Config: {
        color: 'bg-blue-100 text-blue-800 border-blue-200',
        icon: Settings,
      },
      Failed_Update_CLIENT_CONFIG: {
        color: 'bg-red-100 text-red-800 border-red-200',
        icon: AlertCircle,
      },
      Update_CONFIG_MAPPING_CU: {
        color: 'bg-green-100 text-green-800 border-green-200',
        icon: Map,
      },
      Clear_CONFIG_MAPPING_CU: {
        color: 'bg-orange-100 text-orange-800 border-orange-200',
        icon: Trash2,
      },
      Failed_Update_CONFIG_MAPPING_CU: {
        color: 'bg-red-100 text-red-800 border-red-200',
        icon: AlertCircle,
      },
      Failed_Clear_CONFIG_MAPPING_CU: {
        color: 'bg-red-100 text-red-800 border-red-200',
        icon: AlertCircle,
      },
      Update_CONFIG_MAPPING_FU: {
        color: 'bg-green-100 text-green-800 border-green-200',
        icon: Map,
      },
      Clear_CONFIG_MAPPING_FU: {
        color: 'bg-orange-100 text-orange-800 border-orange-200',
        icon: Trash2,
      },
      Failed_Update_CONFIG_MAPPING_FU: {
        color: 'bg-red-100 text-red-800 border-red-200',
        icon: AlertCircle,
      },
      Failed_Clear_CONFIG_MAPPING_FU: {
        color: 'bg-red-100 text-red-800 border-red-200',
        icon: AlertCircle,
      },
      default: {
        color: 'bg-gray-100 text-gray-800 border-gray-200',
        icon: Activity,
      },
    };
    return actionTypes[actionType] || actionTypes.default;
  };

  const actionTypeOptions = [
    'LOGIN_SUCCESS',
    'LOGOUT_SUCCESS',
    'LOGIN_INVALID_USER',
    'LOGIN_PASSWORD_MISMATCH',
    'FORCE_LOGIN',
    'CREATE_NODE',
    'UPDATE_NODE',
    'DELETE_NODE',
    'FORCE_DELETE_NODE',
    'CREATE_LOCATION',
    'DELETE_LOCATION',
    'REGISTER_USER',
    'UPDATE_PRIVILEGE',
    'TOGGLE_USER_ACTIVE',
    'DELETE_USER',
    'RESET_USER_CREDENTIALS',
    'ALARM_DELETE',
    'ARCHIVE_ALARM_DELETE',
    'ALARM_EXPORT',
    'ALARM_EXPORT_FAILED',
    'ARCHIVE_ALARM_EXPORT',
    'ARCHIVE_ALARM_EXPORT_EMPTY',
    'ARCHIVE_ALARM_EXPORT_FAILED',
    'USER_ACTIVITY_LOG_EXPORT',
    'USER_ACTIVITY_LOG_EXPORT_FAILED',
    'TELNET_ACCESS',
    'START_ICMP_SCAN',
    'CANCEL_ICMP_SCAN',
    'RESET_Node',
    'RESET_ADMIN_USERID',
    'RESET_ADMIN_PASSWORD',      
    "UPDATE_USERID",
    "UPDATE_PASSWORD", 
    'RESET_Node',
    'SAVE_CONFIG_REQUEST',
    
  ];

  if (isLoading && logs.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-cyan-50 via-indigo-50 to-cyan-50 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="relative">
            <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
            <div
              className="absolute inset-0 w-16 h-16 border-4 border-transparent border-t-purple-600 rounded-full animate-spin"
              style={{
                animationDirection: 'reverse',
                animationDuration: '1.5s',
              }}
            ></div>
          </div>
          <p className="text-gray-600 font-medium">
            Loading activity dashboard...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="bg-white/80 backdrop-blur-lg rounded-2xl shadow-xl border border-white/20 p-6">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
          <div className="space-y-2">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-cyan-600 to-cyan-600 bg-clip-text text-transparent flex items-center gap-3">
              <div className="p-2 bg-gradient-to-r from-cyan-600 to-cyan-600 rounded-xl">
                <Activity className="w-8 h-8 text-white" />
              </div>
              User Activity
            </h1>
            <div className="flex items-center gap-4 text-sm text-gray-600">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4" />
                <span className="font-medium">{userName}</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                <span>Last updated: {new Date().toLocaleTimeString()}</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-medium transition-all cursor-pointer duration-200 ${
                showFilters
                  ? 'bg-cyan-600 text-white shadow-lg shadow-blue-600/25'
                  : 'bg-white text-blue-600 border border-blue-200 hover:bg-cyan-50'
              }`}
              aria-label={showFilters ? 'Hide filters' : 'Show filters'}
            >
              <Filter className="w-4 h-4" />
              Filters
            </button>
            <div className="relative group">
              <button
                className="cursor-pointer flex items-center gap-2 px-4 py-2 bg-white text-cyan-600 border border-purple-200 rounded-xl font-medium hover:bg-purple-50 transition-all duration-200"
                aria-label="Export options"
              >
                <Download className="w-4 h-4" />
                Export
                <ChevronDown className="w-3 h-3" />
              </button>
              <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-xl shadow-xl border border-gray-200 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
                <button
                  onClick={() => exportLogs('csv')}
                  className="w-full text-left px-4 py-3 hover:bg-gray-50 rounded-t-xl flex items-center gap-2 cursor-pointer"
                  aria-label="Export as CSV"
                >
                  <FileText className="w-4 h-4" />
                  Export as CSV
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 z-0">
        {[
          {
            label: 'Total Logs',
            value: stats.total,
            icon: Activity,
            gradientClass: 'bg-gradient-to-r from-cyan-500 to-cyan-600',
          },
          {
            label: 'Today',
            value: stats.today,
            icon: Clock,
            gradientClass: 'bg-gradient-to-r from-green-500 to-green-600',
          },
          {
            label: 'This Week',
            value: stats.thisWeek,
            icon: Calendar,
            gradientClass: 'bg-gradient-to-r from-cyan-500 to-cyan-600',
          },
          {
            label: 'This Month',
            value: stats.thisMonth,
            icon: TrendingUp,
            gradientClass: 'bg-gradient-to-r from-purple-500 to-purple-600',
          },
        ].map((stat, index) => (
          <div
            key={index}
            className="bg-white/80 backdrop-blur-lg rounded-2xl shadow-xl border border-white/20 p-6 hover:shadow-2xl transition-all duration-300 group"
          >
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <p className="text-sm font-medium text-gray-600">
                  {stat.label}
                </p>
                <p className="text-3xl font-bold text-gray-900">
                  {stat.value.toLocaleString()}
                </p>
              </div>
              <div
                className={`p-3 rounded-xl ${stat.gradientClass} group-hover:scale-110 transition-transform duration-300`}
              >
                <stat.icon className="w-6 h-6 text-white" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Filters Section */}
      {showFilters && (
        <div className="bg-white/80 backdrop-blur-lg rounded-xl shadow-lg border border-white/20 p-4">
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-base font-semibold text-gray-900">
              Filter Activity Logs
            </h2>
            <button
              onClick={() => setShowFilters(false)}
              className="text-gray-600 hover:text-gray-800"
              aria-label="Close filters"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Action Type
              </label>
              <select
                value={tempActionTypeFilter}
                onChange={(e) => setTempActionTypeFilter(e.target.value)}
                className="w-full p-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent text-xs"
                aria-label="Select action type"
              >
                <option value="">All Actions</option>
                {actionTypeOptions.map((action) => (
                  <option key={action} value={action}>
                    {action.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Time Range
              </label>
              <select
                value={tempTimeRange}
                onChange={(e) => handleTimeRangeSelect(e.target.value)}
                className="w-full p-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent text-xs"
                aria-label="Select time range"
              >
                <option value="">Custom</option>
                <option value="today">Today</option>
                <option value="week">This Week</option>
                <option value="month">This Month</option>
                <option value="all">All Time</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                From Date
              </label>
              <input
                type="date"
                value={tempStartDate}
                onChange={(e) => setTempStartDate(e.target.value)}
                className="w-full p-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent text-xs"
                aria-label="Select start date"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                To Date
              </label>
              <input
                type="date"
                value={tempEndDate}
                onChange={(e) => setTempEndDate(e.target.value)}
                className="w-full p-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent text-xs"
                aria-label="Select end date"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-3">
            <button
              onClick={clearFilters}
              className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-all text-xs"
              aria-label="Clear filters"
            >
              Clear
            </button>
            <button
              onClick={applyFilters}
              disabled={isApplyDisabled}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all text-xs ${
                isApplyDisabled
                  ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                  : 'bg-gradient-to-r from-cyan-600 to-cyan-600 text-white hover:shadow-lg'
              }`}
              aria-label="Apply filters"
            >
              Apply
            </button>
          </div>
        </div>
      )}

      {/* Logs Table */}
      <div className="overflow-hidden rounded-2xl shadow-lg bg-white/80 backdrop-blur-lg border border-white/20">
        <div className="overflow-auto" style={{ maxHeight: '60vh' }}>
          <div className="sticky top-0 z-10 bg-gradient-to-r from-cyan-600 to-cyan-600 text-white">
            <div className="flex">
              {[
                { key: 'action_type', label: 'Action Type' },
                { key: 'username', label: 'Username' },
                { key: 'ip_address', label: 'IP Address' },
                { key: 'timestamp', label: 'Timestamp' },
                { key: 'details', label: 'Details' },
              ].map(({ key, label }) => (
                <div
                  key={key}
                  className="px-4 py-2 font-semibold text-left cursor-pointer flex items-center relative"
                  style={{ width: columnWidths[key] }}
                  onClick={() => handleSort(key)}
                >
                  {label}
                  {sortConfig.key === key &&
                    (sortConfig.direction === 'asc' ? (
                      <ChevronUp className="w-4 h-4 inline ml-1" />
                    ) : (
                      <ChevronDown className="w-4 h-4 inline ml-1" />
                    ))}
                  <div
                    className="absolute right-0 top-0 h-full w-2 cursor-ew-resize bg-gray-500"
                    onMouseDown={(e) => startResizing(e, key)}
                  />
                </div>
              ))}
            </div>
          </div>
          {filteredLogsMemo.length > 0 ? (
            filteredLogsMemo.map((log, index) => {
              const { color, icon: Icon } = getActionType(log.action_type);
              return (
                <div
                  key={`${log.id}-${refreshKey}`}
                  className="flex border-b border-gray-200 hover:bg-gray-100 animate-row"
                  onClick={() => setSelectedLog(log)}
                >
                  <div
                    className="px-4 py-2 truncate text-sm text-gray-700"
                    style={{ width: columnWidths.action_type }}
                  >
                    <span
                      className={`inline-flex items-center gap-2 px-2 py-1 rounded-full text-xs font-medium ${color}`}
                    >
                      <Icon className="w-4 h-4" />
                      {log.action_type.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div
                    className="px-4 py-2 truncate text-sm text-gray-700"
                    style={{ width: columnWidths.username }}
                  >
                    {log.username}
                  </div>
                  <div
                    className="px-4 py-2 truncate text-sm text-gray-700"
                    style={{ width: columnWidths.ip_address }}
                  >
                    {log.ip_address}
                  </div>
                  <div
                    className="px-4 py-2 truncate text-sm text-gray-700"
                    style={{ width: columnWidths.timestamp }}
                  >
                    {formatTimestamp(log.timestamp)}
                  </div>
                  <div
                    className="px-4 py-2 truncate text-sm text-gray-700"
                    style={{ width: columnWidths.details }}
                  >
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedLog(log);
                      }}
                      className="text-blue-600 hover:underline"
                      aria-label={`View details for log ${log.id}`}
                    >
                      View
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="flex items-center justify-center p-8">
              <X className="w-12 h-12 text-gray-400 mr-4" />
              <p className="text-gray-600 font-medium">
                No activity logs found. Apply filters to load data.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Pagination */}
      {totalServerPages > 1 && (
        <div className="flex items-center justify-between p-4 bg-white/80 backdrop-blur-lg rounded-2xl shadow-xl border border-white/20">
          <button
            onClick={() => fetchLogs(serverPage - 1)}
            disabled={serverPage === 1}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-medium transition-all ${
              serverPage === 1
                ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                : 'bg-white text-blue-600 border border-blue-200 hover:bg-cyan-50'
            }`}
            aria-label="Previous page"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </button>
          <span className="text-sm text-gray-600">
            Page {serverPage} of {totalServerPages}
          </span>
          <button
            onClick={() => fetchLogs(serverPage + 1)}
            disabled={serverPage === totalServerPages}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-medium transition-all ${
              serverPage === totalServerPages
                ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                : 'bg-white text-blue-600 border border-blue-200 hover:bg-cyan-50'
            }`}
            aria-label="Next page"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Log Details Modal */}
      {selectedLog && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/50">
          <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-6 max-w-2xl w-full mx-4 shadow-xl border border-white/30">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-900">Log Details</h2>
              <button
                onClick={() => setSelectedLog(null)}
                className="text-gray-600 hover:text-gray-800"
                aria-label="Close log details"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="space-y-4">
              <p>
                <strong>Action Type:</strong>{' '}
                <span
                  className={`inline-flex items-center gap-2 px-2 py-1 rounded-full text-xs font-medium ${getActionType(selectedLog.action_type).color}`}
                >
                  {(() => {
                    const Icon = getActionType(selectedLog.action_type).icon;
                    return <Icon className="w-4 h-4" />;
                  })()}
                  {selectedLog.action_type.replace(/_/g, ' ')}
                </span>
              </p>
              <p>
                <strong>Username:</strong> {selectedLog.username}
              </p>
              <p>
                <strong>IP Address:</strong> {selectedLog.ip_address}
              </p>
              <p>
                <strong>Timestamp:</strong>{' '}
                {formatTimestamp(selectedLog.timestamp)}
              </p>
              <p>
                <strong>Details:</strong>
              </p>
              <div className="bg-gray-100 p-4 rounded-xl text-sm text-gray-700">
                {(() => {
                  const details = parseDetails(selectedLog.details);
                  if (Object.keys(details).length === 0) {
                    return (
                      <p className="text-gray-600 italic">
                        No additional details available
                      </p>
                    );
                  }
                  return Object.entries(details).map(([key, value]) => (
                    <p key={key} className="mb-2">
                      <strong>{formatKey(key)}:</strong>{' '}
                      {typeof value === 'object' && value !== null
                        ? JSON.stringify(value)
                        : String(value)}
                    </p>
                  ));
                })()}
              </div>
            </div>
            <div className="flex justify-end mt-6">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-all"
                aria-label="Close log details"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserActivityLog;
