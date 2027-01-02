import React, { useEffect, useState, useRef } from 'react';
import { saveAs } from 'file-saver';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config';
import { startOfDay, endOfDay, format, subDays, startOfMonth } from 'date-fns';
import { motion } from 'framer-motion';
import { toast } from 'react-toastify';
import {
  RefreshCw,
  Download,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  Trash2,
  Archive,
} from 'react-feather';
import { AlertTriangle, CheckCircle } from 'lucide-react';
import _ from 'lodash';
import Draggable from 'react-draggable';
import ExcelJS from 'exceljs';
import CompanyLogo from '../assets/logo1.png';

const ARCHIVE_COLUMNS = [
  { key: 's_no', label: 'S No', width: '3%' },
  { key: 'station_name', label: 'Station Name', width: '9%' },
  { key: 'device_type', label: 'Device Type\n(5022/5040/5080)', width: '7%' },
  { key: 'port_no', label: 'Port (# 1-8)', width: '6%' },
  { key: 'port_status', label: 'Port Status\n(Up/Down)', width: '6%' },
  { key: 'connected_to', label: 'Connected to', width: '10%' },
  { key: 'nw_ring', label: 'NW Ring', width: '7%' },
  { key: 'ip_address', label: 'IP Address', width: '8%' },
  { key: 'alarm_generated_time', label: 'Alarm Generated Time\n(YYYY-MM-DD HH:MM:SS)', width: '11%' },
  { key: 'alarm_closed_time', label: 'Alarm Closed Time\n(YYYY-MM-DD HH:MM:SS)', width: '11%' },
  { key: 'duration', label: 'Alarm Duration\n(D:H:M:S)', width: '8%' },
  { key: 'archived_at', label: 'Archived At', width: '14%' },
];

const formatAlarmTime = (value) => {
  if (!value) return '';
  const match = String(value).match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/);
  return match ? `${match[1]} ${match[2]}` : String(value);
};

const formatAlarmDuration = (value) => {
  if (value === undefined || value === null || value === '' || String(value).toUpperCase() === 'N/A') return 'N/A';
  const seconds = Number(value);
  if (!Number.isFinite(seconds)) return String(value);
  const total = Math.max(0, Math.floor(seconds));
  return [
    Math.floor(total / 86400),
    Math.floor(total / 3600) % 24,
    Math.floor(total / 60) % 60,
    total % 60,
  ].map((part) => String(part).padStart(2, '0')).join(':');
};

const ArchiveAlarms = ({ userName, isAdmin }) => {
  const [tableData, setTableData] = useState([]);
  const [tableStartDate, setTableStartDate] = useState(null);
  const [tableEndDate, setTableEndDate] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalAlarmsCount, setTotalAlarmsCount] = useState(0);
  const [nodeNameFilter, setNodeNameFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [nodes, setNodes] = useState([]);
  const [isFilterApplied, setIsFilterApplied] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [userPassword, setUserPassword] = useState('');
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [sortConfig, setSortConfig] = useState({
    key: 'timestamp',
    direction: 'desc',
  });
  const [presetFilter, setPresetFilter] = useState('');
  const [columnWidths, setColumnWidths] = useState(() =>
    Object.fromEntries(ARCHIVE_COLUMNS.map(({ key, width }) => [key, width]))
  );
  const [isResizing, setIsResizing] = useState(null);
  const [appliedFilters, setAppliedFilters] = useState({
    nodeName: '',
    category: '',
    startDate: null,
    endDate: null,
  });
  const resizeRef = useRef({ column: null, startX: 0, startWidth: 0 });
  const passwordInputRef = useRef(null);
  const navigate = useNavigate();
  const itemsPerPage = 500;
  const [showExportLimitModal, setShowExportLimitModal] = useState(false);
  const [exportTotalCount, setExportTotalCount] = useState(0);

  const categoryOptionsByModel = {
    "Tansy Lite": ['e1', 'optical', 'ethernet'],
    '5022': ['optical', 'ethernet'],
    '5040': ['optical', 'ethernet'],
    '5080': ['optical', 'ethernet'],
    neon5600: ['io', 'ethernet', 'rasta', 'quard'],
  };

  const effectiveIsAdmin =
    typeof isAdmin === 'boolean'
      ? isAdmin
      : localStorage.getItem('isAdmin') === '1' ||
        localStorage.getItem('isAdmin') === 'true';

  const debouncedSaveFilters = useRef(
    _.debounce((filters) => {
      localStorage.setItem('archiveAlarmTableFilters', JSON.stringify(filters));
    }, 500)
  ).current;

  useEffect(() => {
    if (!effectiveIsAdmin) {
      toast.warn('Access restricted to admin users only');
      return;
    }
    const saved = JSON.parse(localStorage.getItem('archiveAlarmTableFilters') || '{}');
    if (saved.startDate) setTableStartDate(new Date(saved.startDate));
    if (saved.endDate) setTableEndDate(new Date(saved.endDate));
    if (saved.nodeNameFilter) setNodeNameFilter(saved.nodeNameFilter);
    if (saved.categoryFilter) setCategoryFilter(saved.categoryFilter || '');

    fetchNodeNames();

    return () => {
      debouncedSaveFilters.cancel();
    };
  }, [effectiveIsAdmin]);

  useEffect(() => {
    debouncedSaveFilters({
      startDate: tableStartDate?.toISOString(),
      endDate: tableEndDate?.toISOString(),
      nodeNameFilter,
      categoryFilter,
      presetFilter,
    });
  }, [tableStartDate, tableEndDate, nodeNameFilter, categoryFilter, presetFilter]);

  useEffect(() => {
    if (!tableStartDate || !tableEndDate || tableEndDate < tableStartDate) {
      setIsFilterApplied(false);
    }
  }, [tableStartDate, tableEndDate]);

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

  useEffect(() => {
    if (showDeleteModal && passwordInputRef.current) {
      passwordInputRef.current.focus();
    }
  }, [showDeleteModal]);

  const fetchNodeNames = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/archivednodeNames`, {
        headers: { 'Content-Type': 'application/json' },
        withCredentials: true,
      });

      const data = response.data || [];

      const formatted = Array.isArray(data)
        ? data.map((item) =>
            typeof item === 'string'
              ? { name: item, device_model: '' }
              : {
                  name: item.name || item.node_name,
                  device_model: (item.device_model || item.model || item.type || '')
                    .toString()
                    .trim()
                    .toLowerCase(),
                }
          )
        : [];

      const unique = formatted.filter(
        (n) => n.name && n.name.toLowerCase() !== 'all nodes'
      );

      setNodes(unique);
    } catch (error) {
      console.error('Error fetching node names:', error);
      if (error.response?.status === 401) {
        localStorage.removeItem('isAdmin');
        navigate('/login?sessionExpired=true', { replace: true });
      }
    }
  };

  const getSelectedNodeModel = () => {
    if (!nodeNameFilter) return null;
    const node = nodes.find((n) => n.name === nodeNameFilter);
    return node?.device_model || null;
  };

  const formatDateForBackend = (date) => {
    if (!date) return null;
    return format(new Date(date), 'yyyy-MM-dd HH:mm:ss');
  };

  const fetchAlarms = async (page = currentPage) => {
  
    if (!effectiveIsAdmin) return;
    setIsLoading(true);

    try {
      const params = {
        page,
        pageSize: itemsPerPage,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction.toUpperCase(),
      };

      if (nodeNameFilter) params.nodeName = nodeNameFilter;
      if (categoryFilter) params.category = categoryFilter;
      if (tableStartDate) params.fromDate = formatDateForBackend(tableStartDate);
      if (tableEndDate) params.toDate = formatDateForBackend(tableEndDate);

      const response = await axios.get(`${API_BASE_URL}/api/archive-alarms`, {
        params,
        headers: { 'Content-Type': 'application/json' },
        withCredentials: true,
      });

      const allAlarms = response.data?.alarms || [];
      setTableData(allAlarms);
      setTotalPages(response.data.totalPages || 1);
      setTotalAlarmsCount(response.data.totalRecords || 0);

      setAppliedFilters({
        nodeName: nodeNameFilter || '',
        category: categoryFilter || '',
        startDate: tableStartDate ? formatDateForBackend(tableStartDate) : null,
        endDate: tableEndDate ? formatDateForBackend(tableEndDate) : null,
      });

      if (allAlarms.length === 0) {
        toast.info('No archived alarms found for the selected filters');
      }
    } catch (error) {
      console.error('Error fetching archived alarms:', error);
      if (error.response?.status === 401) {
        localStorage.removeItem('isAdmin');
        navigate('/login?sessionExpired=true', { replace: true });
      } else {
        setTableData([]);
        toast.error('Failed to fetch archived alarms');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteAlarms = async () => {
    if (!userPassword) {
      toast.warn('Please enter your password to proceed.');
      return;
    }
    if (!isConfirmed) {
      toast.warn('Please confirm the deletion by checking the box.');
      return;
    }

    setIsDeleting(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/archive-alarms`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nodeName: nodeNameFilter || undefined,
          category: categoryFilter || undefined,
          fromDate: tableStartDate ? formatDateForBackend(tableStartDate) : null,
          toDate: tableEndDate ? formatDateForBackend(tableEndDate) : null,
          userId: userName,
          password: userPassword,
        }),
        credentials: 'include',
      });

      const data = await response.json();
      if (response.ok) {
        toast.success(`${data.deletedCount || 0} archived alarms deleted successfully`);
        setTableData([]);
        setTotalAlarmsCount(0);
        setIsFilterApplied(false);
        setShowDeleteModal(false);
        setUserPassword('');
        setIsConfirmed(false);
        setAppliedFilters({
          nodeName: '',
          category: '',
          startDate: null,
          endDate: null,
        });
      } else {
        if (response.status === 401) {
          toast.error(data.message || 'Invalid password.');
          setUserPassword('');
          passwordInputRef.current?.focus();
        } else {
          toast.error(data.message || 'Failed to delete archived alarms');
        }
      }
    } catch (error) {
      toast.error('Failed to delete archived alarms');
    } finally {
      setIsDeleting(false);
    }
  };

  const deleteAlarmsByFilter = () => {
    if (!isFilterApplied || !tableStartDate || !tableEndDate) {
      toast.warn('Please apply valid filters before deleting alarms.');
      return;
    }
    setShowDeleteModal(true);
  };

  const handlePasswordKeyDown = (e) => {
    e.stopPropagation();
  };

  const exportToExcel = async (proceed = false) => {
  if (!isFilterApplied || !tableStartDate || !tableEndDate) {
    toast.warn('Please apply valid filters before exporting alarms.');
    return;
  }

  const toastId = toast.loading('Exporting archived alarms to Excel...');

  try {
    const params = {
      proceed: proceed ? 'true' : 'false',
      nodeName: nodeNameFilter || undefined,
      category: categoryFilter || undefined,
      fromDate: tableStartDate ? formatDateForBackend(tableStartDate) : undefined,
      toDate: tableEndDate ? formatDateForBackend(tableEndDate) : undefined,
    };

    const response = await axios.get(`${API_BASE_URL}/api/archive-alarms/export`, {
      params,
      headers: { 'Content-Type': 'application/json' },
      withCredentials: true,
    });

    if (response.data.limitExceeded) {
      setExportTotalCount(response.data.totalCount || 0);
      setShowExportLimitModal(true);
      toast.update(toastId, {
        render: 'Export limit exceeded',
        type: 'warning',
        isLoading: false,
        autoClose: 3000,
      });
      return;
    }

    const dataToExport = response.data.alarms || [];

    if (dataToExport.length === 0) {
      toast.update(toastId, {
        render: 'No archived alarms to export',
        type: 'info',
        isLoading: false,
        autoClose: 3000,
      });
      return;
    }

    // ===== Create Workbook =====
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Archived Alarms');
    let currentRow = 1;

    // Logo
    const responseImg = await fetch(CompanyLogo);
    const imageBlob = await responseImg.blob();
    const imageBuffer = await imageBlob.arrayBuffer();

    const imageId = workbook.addImage({
      buffer: imageBuffer,
      extension: 'png',
    });

    worksheet.mergeCells('A1:D6');
    worksheet.addImage(imageId, {
      tl: { col: 0, row: 0 },
      br: { col: 4, row: 6 },
      editAs: 'oneCell',
    });
    currentRow = 7;

    // Title
    const titleRow = worksheet.addRow(['NMS Archived Alarm Report']);
    titleRow.getCell(1).font = { bold: true, size: 14 };
    worksheet.mergeCells(`A${currentRow}:D${currentRow}`);
    currentRow++;
    worksheet.addRow([]);
    currentRow++;

    // Report Details
    const reportDetails = [
      { key: 'Company Name', value: 'Team Engineers Advanced Technologies India Pvt Ltd' },
      { key: 'Product', value: 'NMS' },
      { key: 'Excel Generated Time', value: format(new Date(), 'yyyy-MM-dd HH:mm:ss') },
      { key: 'Exported By', value: userName || 'Unknown' },
      { key: 'Export Date', value: format(new Date(), 'yyyy-MM-dd HH:mm:ss') },
      { key: 'Category', value: categoryFilter || 'All' },
      {
        key: 'Date Range',
        value:
          tableStartDate && tableEndDate
            ? `${format(new Date(tableStartDate), 'yyyy-MM-dd HH:mm:ss')} to ${format(
                new Date(tableEndDate),
                'yyyy-MM-dd HH:mm:ss'
              )}`
            : 'N/A',
      },
      { key: 'Node Name', value: nodeNameFilter || 'All Nodes' },
    ];

    reportDetails.forEach((item) => {
      const row = worksheet.addRow([item.key, item.value]);
      row.getCell(1).font = { bold: true };
      row.getCell(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE0E0E0' },
      };
      row.getCell(2).font = { bold: true };
      currentRow++;
    });

    worksheet.addRow([]);
    currentRow++;

    // Status Color Legend
    const statusColors = [
      {
        status: 'Down / Off / Fail / Unreachable / Invalid IP',
        color: 'FFEF5350',
        description: 'Red - Critical',
      },
      {
        status: 'Up / On / Alive',
        color: 'FF66BB6A',
        description: 'Green - Normal',
      },
    ];

    const statusLegendHeader = worksheet.addRow(['Status Color Legend', '']);
    statusLegendHeader.eachCell((cell) => {
      cell.font = { bold: true };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE0E0E0' },
      };
    });
    worksheet.mergeCells(`A${currentRow}:B${currentRow}`);
    currentRow++;

    statusColors.forEach((item) => {
      const row = worksheet.addRow([item.status, item.description]);
      row.getCell(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: item.color },
      };
      currentRow++;
    });

    worksheet.addRow([]);
    currentRow++;

    // ===== Table Columns =====
    worksheet.columns = [
      { key: 's_no', width: 8 }, { key: 'station_name', width: 24 },
      { key: 'device_type', width: 16 }, { key: 'port_no', width: 14 },
      { key: 'port_status', width: 14 }, { key: 'connected_to', width: 28 },
      { key: 'nw_ring', width: 18 }, { key: 'ip_address', width: 18 },
      { key: 'alarm_generated_time', width: 23 }, { key: 'alarm_closed_time', width: 23 },
      { key: 'duration', width: 18 }, { key: 'archived_at', width: 23 },
    ];

    const headerRow = worksheet.addRow(ARCHIVE_COLUMNS.map(({ label }) => label.replace('\n', ' ')));

    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF000000' },
      };
    });

    worksheet.autoFilter = {
      from: { row: headerRow.number, column: 1 },
      to: { row: headerRow.number, column: ARCHIVE_COLUMNS.length },
    };

    // ===== Data Rows =====
    dataToExport.forEach((row, index) => {
      const newRow = worksheet.addRow({
        s_no: index + 1,
        station_name: row.node_name || 'Unknown',
        device_type: row.model || 'Unknown',
        port_no: row.alarm_id || 'N/A',
        port_status: row.status || 'N/A',
        connected_to: row.connected_to || 'N/A',
        nw_ring: row.nw_ring || 'N/A',
        ip_address: row.ip_address || 'N/A',
        alarm_generated_time: formatAlarmTime(row.alarm_generated_time),
        alarm_closed_time: row.alarm_closed_time ? formatAlarmTime(row.alarm_closed_time) : (String(row.status || '').toUpperCase() === 'DOWN' ? 'Awaiting recovery' : ''),
        duration: formatAlarmDuration(row.alarm_duration_time),
        archived_at: row.archived_at
          ? format(new Date(row.archived_at), 'yyyy-MM-dd HH:mm:ss')
          : 'N/A',
      });

      // Status color
      const normalizedStatus = (row.status || '').trim().toLowerCase();
      if (['down', 'off', 'fail', 'unreachable', 'invalid ip'].includes(normalizedStatus)) {
        newRow.getCell('port_status').fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFEF5350' },
        };
      } else if (['up', 'on', 'alive'].includes(normalizedStatus)) {
        newRow.getCell('port_status').fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FF66BB6A' },
        };
      }
    });

    // ===== Download =====
    const buffer = await workbook.xlsx.writeBuffer();
    const fileName = `archive_alarms_${categoryFilter || 'all'}_${format(
      new Date(),
      'yyyy-MM-dd'
    )}.xlsx`;

    saveAs(new Blob([buffer]), fileName);

    toast.update(toastId, {
      render: `Exported ${dataToExport.length} archived alarms`,
      type: 'success',
      isLoading: false,
      autoClose: 3000,
    });
  } catch (error) {
    console.error('Export Error:', error);

    let errorMessage = 'Failed to export archived alarms';

    if (error.response) {
      if (error.response.status === 400 && error.response.data?.limitExceeded) {
        setExportTotalCount(error.response.data.totalCount || 0);
        setShowExportLimitModal(true);
        toast.update(toastId, {
          render: 'Export limit exceeded',
          type: 'warning',
          isLoading: false,
          autoClose: 3000,
        });
        return;
      }

      if (error.response.status === 401) {
        localStorage.removeItem('isAdmin');
        navigate('/login?sessionExpired=true', { replace: true });
      }

      errorMessage = error.response.data?.message || errorMessage;
    }

    toast.update(toastId, {
      render: errorMessage,
      type: 'error',
      isLoading: false,
      autoClose: 5000,
    });
  }
};
  // const exportToExcel = async (proceed = false) => {
  //   if (!isFilterApplied || !tableStartDate || !tableEndDate) {
  //     toast.warn('Please apply valid filters before exporting alarms.');
  //     return;
  //   }

  //   const toastId = toast.loading('Exporting archived alarms to Excel...');
  //   try {
  //     const params = {
  //       proceed: proceed ? 'true' : 'false',
  //       nodeName: nodeNameFilter || undefined,
  //       category: categoryFilter || undefined,
  //       fromDate: tableStartDate ? formatDateForBackend(tableStartDate) : undefined,
  //       toDate: tableEndDate ? formatDateForBackend(tableEndDate) : undefined,
  //     };

  //     const response = await axios.get(`${API_BASE_URL}/api/archive-alarms/export`, {
  //       params,
  //       headers: { 'Content-Type': 'application/json' },
  //       withCredentials: true,
  //     });

  //     if (response.data.limitExceeded) {
  //       setExportTotalCount(response.data.totalCount || 0);
  //       setShowExportLimitModal(true);
  //       toast.update(toastId, {
  //         render: 'Export limit exceeded',
  //         type: 'warning',
  //         isLoading: false,
  //         autoClose: 3000,
  //       });
  //       return;
  //     }

  //     let dataToExport = response.data.alarms || [];

  //     if (dataToExport.length === 0) {
  //       toast.update(toastId, {
  //         render: 'No archived alarms to export',
  //         type: 'info',
  //         isLoading: false,
  //         autoClose: 3000,
  //       });
  //       return;
  //     }

  //     const workbook = new ExcelJS.Workbook();
  //     const worksheet = workbook.addWorksheet('Archived Alarms');
  //     let currentRow = 1;

  //     // Logo
  //     const responseImg = await fetch(CompanyLogo);
  //     const imageBlob = await responseImg.blob();
  //     const imageBuffer = await imageBlob.arrayBuffer();
  //     const imageId = workbook.addImage({
  //       buffer: imageBuffer,
  //       extension: 'png',
  //     });

  //     worksheet.mergeCells('A1:D6');
  //     worksheet.addImage(imageId, {
  //       tl: { col: 0, row: 0 },
  //       br: { col: 4, row: 6 },
  //       editAs: 'oneCell',
  //     });
  //     currentRow = 7;

  //     // Title
  //     const titleRow = worksheet.addRow(['NMS Archived Alarm Report']);
  //     titleRow.getCell(1).font = { bold: true, size: 14 };
  //     worksheet.mergeCells(`A${currentRow}:D${currentRow}`);
  //     currentRow++;
  //     worksheet.addRow([]);
  //     currentRow++;

  //     // Report details
  //     const reportDetails = [
  //       { key: 'Company Name', value: 'Team Engineers Advanced Technologies India Pvt Ltd' },
  //       { key: 'Product', value: 'NMS' },
  //       { key: 'Excel Generated Time', value: format(new Date(), 'yyyy-MM-dd HH:mm:ss') },
  //       { key: 'Exported By', value: userName || 'Unknown' },
  //       { key: 'Export Date', value: format(new Date(), 'yyyy-MM-dd HH:mm:ss') },
  //       { key: 'Category', value: categoryFilter || 'All' },
  //       {
  //         key: 'Date Range',
  //         value:
  //           tableStartDate && tableEndDate
  //             ? `${format(new Date(tableStartDate), 'yyyy-MM-dd HH:mm:ss')} to ${format(
  //                 new Date(tableEndDate),
  //                 'yyyy-MM-dd HH:mm:ss'
  //               )}`
  //             : 'N/A',
  //       },
  //       { key: 'Node Name', value: nodeNameFilter || 'All Nodes' },
  //     ];

  //     reportDetails.forEach((item) => {
  //       const row = worksheet.addRow([item.key, item.value]);
  //       row.getCell(1).font = { bold: true };
  //       row.getCell(1).fill = {
  //         type: 'pattern',
  //         pattern: 'solid',
  //         fgColor: { argb: 'FFE0E0E0' },
  //       };
  //       row.getCell(2).font = { bold: true };
  //       currentRow++;
  //     });

  //     worksheet.addRow([]);
  //     currentRow++;

  //     // Status legend
  //     const statusColors = [
  //       {
  //         status: 'Down/Off/Fail/Unreachable/Invalid IP',
  //         color: 'FFEF5350',
  //         description: 'Red - Critical',
  //       },
  //       {
  //         status: 'Up/On/Alive',
  //         color: 'FF66BB6A',
  //         description: 'Green - Normal',
  //       },
  //     ];

  //     const statusLegendHeader = worksheet.addRow(['Status Color Legend', '']);
  //     statusLegendHeader.eachCell((cell) => {
  //       cell.font = { bold: true };
  //       cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E0E0' } };
  //     });
  //     worksheet.mergeCells(`A${currentRow}:B${currentRow}`);
  //     currentRow++;

  //     statusColors.forEach((item) => {
  //       const row = worksheet.addRow([item.status, item.description]);
  //       row.getCell(1).fill = {
  //         type: 'pattern',
  //         pattern: 'solid',
  //         fgColor: { argb: item.color },
  //       };
  //       currentRow++;
  //     });

  //     worksheet.addRow([]);
  //     currentRow++;

  //     // Table headers
  //     worksheet.columns = [
  //       { key: 'node_name', width: 22 },
  //       { key: 'model', width: 16 },
  //       { key: 'ip_address', width: 16 },
  //       { key: 'location', width: 14 },
  //       { key: 'category', width: 14 },
  //       { key: 'alarm_id', width: 14 },
  //       { key: 'status', width: 12 },
  //       { key: 'timestamp', width: 22 },
  //       { key: 'archived_at', width: 22 },
  //     ];

  //     const headerRow = worksheet.addRow([
  //       'Name',
  //       'Model',
  //       'IP Address',
  //       'Location',
  //       'Category',
  //       'Port#',
  //       'Status',
  //       'Timestamp',
  //       'Archived At',
  //     ]);

  //     headerRow.eachCell((cell) => {
  //       cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  //       cell.fill = {
  //         type: 'pattern',
  //         pattern: 'solid',
  //         fgColor: { argb: 'FF000000' },
  //       };
  //     });

  //     worksheet.autoFilter = {
  //       from: { row: headerRow.number, column: 1 },
  //       to: { row: headerRow.number, column: 9 },
  //     };
  //     currentRow++;

  //     // Data rows
  //     dataToExport.forEach((row) => {
  //       const newRow = worksheet.addRow({
  //         node_name: row.node_name || 'Unknown',
  //         model: row.model || row.device_type || 'Unknown',
  //         ip_address: row.ip_address || 'N/A',
  //         location: row.location || 'N/A',
  //         category: row.category || 'N/A',
  //         alarm_id: row.alarm_id || 'N/A',
  //         status: row.status || 'N/A',
  //         timestamp: row.timestamp
  //           ? format(new Date(row.timestamp), 'yyyy-MM-dd HH:mm:ss')
  //           : 'N/A',
  //         archived_at: row.archived_at
  //           ? format(new Date(row.archived_at), 'yyyy-MM-dd HH:mm:ss')
  //           : 'N/A',
  //       });

  //       const normalizedStatus = (row.status || '').trim().toLowerCase();
  //       if (['down', 'off', 'fail', 'unreachable', 'invalid ip'].includes(normalizedStatus)) {
  //         newRow.getCell('status').fill = {
  //           type: 'pattern',
  //           pattern: 'solid',
  //           fgColor: { argb: 'FFEF5350' },
  //         };
  //       } else if (['up', 'on', 'alive'].includes(normalizedStatus)) {
  //         newRow.getCell('status').fill = {
  //           type: 'pattern',
  //           pattern: 'solid',
  //           fgColor: { argb: 'FF66BB6A' },
  //         };
  //       }
  //     });

  //     const buffer = await workbook.xlsx.writeBuffer();
  //     saveAs(
  //       new Blob([buffer]),
  //       `archive_alarms_${categoryFilter || 'all'}_${format(new Date(), 'yyyy-MM-dd')}.xlsx`
  //     );

  //     toast.update(toastId, {
  //       render: `Exported ${dataToExport.length} archived alarms`,
  //       type: 'success',
  //       isLoading: false,
  //       autoClose: 3000,
  //     });
  //   } catch (error) {
  //     console.error('Export Error:', error);
  //     let errorMessage = 'Failed to export archived alarms';

  //     if (error.response) {
  //       if (error.response.status === 400 && error.response.data.limitExceeded) {
  //         setExportTotalCount(error.response.data.totalCount || 0);
  //         setShowExportLimitModal(true);
  //         toast.update(toastId, {
  //           render: 'Export limit exceeded',
  //           type: 'warning',
  //           isLoading: false,
  //           autoClose: 3000,
  //         });
  //         return;
  //       }
  //       if (error.response.status === 401) {
  //         localStorage.removeItem('isAdmin');
  //         navigate('/login?sessionExpired=true', { replace: true });
  //       }
  //       errorMessage = error.response.data.message || errorMessage;
  //     }

  //     toast.update(toastId, {
  //       render: errorMessage,
  //       type: 'error',
  //       isLoading: false,
  //       autoClose: 5000,
  //     });
  //   }
  // };

  const handleExportCancel = () => {
    setShowExportLimitModal(false);
    setExportTotalCount(0);
  };

  const handleExportProceed = () => {
    setShowExportLimitModal(false);
    exportToExcel(true);
  };

  const handleApplyFilter = () => {
    if (!tableStartDate || !tableEndDate) {
      toast.warn('Please select both From and To dates.');
      return;
    }
    if (tableEndDate < tableStartDate) {
      toast.warn('End date cannot be before start date.');
      return;
    }
    setIsFilterApplied(true);
    setCurrentPage(1);
    fetchAlarms(1);
  };

  const handleResetAll = () => {
    setTableStartDate(null);
    setTableEndDate(null);
    setNodeNameFilter('');
    setCategoryFilter('');
    setPresetFilter('');
    setIsFilterApplied(false);
    setTableData([]);
    setCurrentPage(1);
    setTotalPages(1);
    setTotalAlarmsCount(0);
    setSortConfig({ key: 'timestamp', direction: 'desc' });
    setAppliedFilters({
      nodeName: '',
      category: '',
      startDate: null,
      endDate: null,
    });
  };

  const handlePresetChange = (e) => {
    const value = e.target.value;
    setPresetFilter(value);
    const today = new Date();
    today.setHours(23, 59, 59, 999);

    if (value === 'today') {
      setTableStartDate(startOfDay(today));
      setTableEndDate(endOfDay(today));
    } else if (value === 'last7') {
      setTableStartDate(startOfDay(subDays(today, 6)));
      setTableEndDate(endOfDay(today));
    } else if (value === 'thisMonth') {
      setTableStartDate(startOfDay(startOfMonth(today)));
      setTableEndDate(endOfDay(today));
    } else {
      setTableStartDate(null);
      setTableEndDate(null);
    }
    setTableData([]);
    setIsFilterApplied(false);
  };

  const handleNodeNameChange = (e) => {
    setNodeNameFilter(e.target.value);
    setCategoryFilter('');
    setCurrentPage(1);
    setTableData([]);
    setIsFilterApplied(false);
  };

  const handleCategoryChange = (e) => {
    setCategoryFilter(e.target.value);
    setCurrentPage(1);
    setTableData([]);
    setIsFilterApplied(false);
  };

  const handleStartDateChange = (e) => {
    setTableStartDate(e.target.value ? new Date(e.target.value) : null);
    setPresetFilter('');
    setTableData([]);
    setIsFilterApplied(false);
  };

  const handleEndDateChange = (e) => {
    setTableEndDate(e.target.value ? new Date(e.target.value) : null);
    setPresetFilter('');
    setTableData([]);
    setIsFilterApplied(false);
  };

  const sortData = (key) => {
    let direction =
      sortConfig.key === key && sortConfig.direction === 'asc' ? 'desc' : 'asc';
    if (key === 'timestamp' && sortConfig.key !== key) direction = 'desc';
    setSortConfig({ key, direction });

    setTableData((prev) =>
      [...prev].sort((a, b) => {
        if (key === 'timestamp' || key === 'archived_at') {
          const valueA = key === 'timestamp' ? a.latest_timestamp || a.timestamp : a.archived_at;
          const valueB = key === 'timestamp' ? b.latest_timestamp || b.timestamp : b.archived_at;
          const dateA = valueA ? new Date(valueA) : new Date(0);
          const dateB = valueB ? new Date(valueB) : new Date(0);
          return direction === 'asc' ? dateA - dateB : dateB - dateA;
        }
        return direction === 'asc'
          ? String(a[key] || '').localeCompare(String(b[key] || ''))
          : String(b[key] || '').localeCompare(String(a[key] || ''));
      })
    );
  };

  const startResizing = (e, columnKey) => {
    e.preventDefault();
    const columnElement = e.target.parentElement;
    const startWidth = columnElement.offsetWidth;
    setIsResizing(columnKey);
    resizeRef.current = { column: columnElement, startX: e.clientX, startWidth };
  };

  const getStatusIcon = (status) => {
    if (!status) return null;
    const s = status.toLowerCase();
    if (['down', 'off', 'fail', 'unreachable', 'invalid ip'].includes(s)) {
      return <AlertTriangle size={16} className="text-red-600" />;
    }
    if (['up', 'on', 'alive'].includes(s)) {
      return <CheckCircle size={16} className="text-green-600" />;
    }
    return null;
  };

  const isFilterUnchanged =
    nodeNameFilter === appliedFilters.nodeName &&
    categoryFilter === appliedFilters.category &&
    (tableStartDate ? formatDateForBackend(tableStartDate) : null) ===
      appliedFilters.startDate &&
    (tableEndDate ? formatDateForBackend(tableEndDate) : null) ===
      appliedFilters.endDate;

  const startAlarm = (currentPage - 1) * itemsPerPage + 1;
  const endAlarm = Math.min(currentPage * itemsPerPage, totalAlarmsCount);

  if (!effectiveIsAdmin) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-100 text-black">
        <h1 className="text-2xl font-bold text-red-600">Access Denied: Admin Required</h1>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <div className="flex-1 h-screen flex flex-col bg-gray-100 text-black bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
        <div className="flex-grow p-4 sm:p-6 space-y-6">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/80 backdrop-blur-lg rounded-2xl shadow-xl border border-white/20 p-6"
          >
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
              <div className="space-y-2">
                <h1 className="text-4xl font-bold bg-gradient-to-r from-cyan-600 to-cyan-600 bg-clip-text text-transparent flex items-center gap-3">
                  <div className="p-2 bg-gradient-to-r from-cyan-600 to-cyan-600 rounded-xl">
                    <Archive className="w-8 h-8 text-white" />
                  </div>
                  Archived Alarm Data
                </h1>
                <div className="flex items-center gap-4 text-sm text-gray-600">
                  <span>Alarms of deleted nodes</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => exportToExcel(false)}
                  className={`flex items-center gap-2 px-4 py-2 bg-white text-cyan-600 border border-purple-200 rounded-xl font-medium transition-all duration-200 cursor-pointer ${
                    !isFilterApplied || !tableStartDate || !tableEndDate
                      ? 'opacity-50 cursor-not-allowed'
                      : 'hover:bg-purple-50'
                  }`}
                  disabled={!isFilterApplied || !tableStartDate || !tableEndDate}
                >
                  <Download className="w-4 h-4" />
                  Export Excel
                </button>
              </div>
            </div>
          </motion.div>

          {/* Filters & Table */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/80 backdrop-blur-lg rounded-2xl shadow-xl border border-white/20 p-4 sm:p-6"
          >
            <div className="border border-gray-200 rounded-lg p-4 bg-gray-50 mb-4">
              <div className="flex flex-wrap gap-4 items-center">
                {/* Node Select */}
                <select
                  className="px-4 py-2 border border-gray-300 rounded-xl bg-white text-sm text-gray-700 w-full sm:w-48"
                  value={nodeNameFilter}
                  onChange={handleNodeNameChange}
                >
                  <option value="">All Nodes</option>
                  {nodes.map((node) => (
                    <option key={node.name} value={node.name}>
                      {node.name} {node.device_model ? `(${node.device_model})` : ''}
                    </option>
                  ))}
                </select>

                {/* Category Select */}
                {/* <select
                  className="px-4 py-2 border border-gray-300 rounded-xl bg-white text-sm text-gray-700 w-full sm:w-40"
                  value={categoryFilter}
                  onChange={handleCategoryChange}
                  disabled={!nodeNameFilter}
                >
                  <option value="">All Categories</option>
                  {(categoryOptionsByModel[getSelectedNodeModel()] || []).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select> */}

                {/* Preset */}
                <select
                  className="px-4 py-2 border border-gray-300 rounded-xl bg-white text-sm text-gray-700 w-full sm:w-40"
                  value={presetFilter}
                  onChange={handlePresetChange}
                >
                  <option value="">Custom Range</option>
                  <option value="today">Today</option>
                  <option value="last7">Last 7 Days</option>
                  <option value="thisMonth">This Month</option>
                </select>

                <input
                  type="datetime-local"
                  value={tableStartDate ? format(tableStartDate, "yyyy-MM-dd'T'HH:mm") : ''}
                  onChange={handleStartDateChange}
                  className="px-4 py-2 border border-gray-300 rounded-xl bg-white text-sm text-gray-700 w-full sm:w-48"
                />
                <span className="text-gray-500">-</span>
                <input
                  type="datetime-local"
                  value={tableEndDate ? format(tableEndDate, "yyyy-MM-dd'T'HH:mm") : ''}
                  onChange={handleEndDateChange}
                  className="px-4 py-2 border border-gray-300 rounded-xl bg-white text-sm text-gray-700 w-full sm:w-48"
                />

                <button
                  onClick={handleApplyFilter}
                  className="px-4 py-2 bg-gradient-to-r from-cyan-600 to-cyan-600 text-white rounded-xl text-sm hover:shadow-lg transition duration-200 w-full sm:w-auto cursor-pointer"
                >
                  Apply
                </button>

                <button
                  onClick={deleteAlarmsByFilter}
                  className={`px-4 py-2 bg-red-600 text-white rounded-xl text-sm transition duration-200 flex items-center w-full sm:w-auto ${
                    !isFilterApplied || !isFilterUnchanged || !tableStartDate || !tableEndDate
                      ? 'opacity-50 cursor-not-allowed'
                      : 'hover:bg-red-700 cursor-pointer'
                  }`}
                  disabled={
                    !isFilterApplied || !isFilterUnchanged || !tableStartDate || !tableEndDate
                  }
                >
                  <Trash2 size={16} className="mr-2" />
                  Delete
                </button>

                <button
                  onClick={handleResetAll}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-sm hover:bg-gray-200 transition duration-200 w-full sm:w-auto cursor-pointer"
                >
                  Clear Filters
                </button>
              </div>
            </div>

            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
              <p className="text-sm text-gray-600 font-bold">
                {isFilterApplied && isFilterUnchanged ? (
                  <>
                    Showing {startAlarm} - {endAlarm} of {totalAlarmsCount}
                    {categoryFilter ? ` (${categoryFilter})` : ''}
                    {tableStartDate && tableEndDate && (
                      <>
                        {' '}
                        from {format(tableStartDate, 'dd/MM/yyyy HH:mm')} to{' '}
                        {format(tableEndDate, 'dd/MM/yyyy HH:mm')}
                      </>
                    )}
                    , Node: {nodeNameFilter || 'All Nodes'}
                  </>
                ) : (
                  'Please click Apply to view the current applied filter data'
                )}
              </p>
            </div>

            {/* Table */}
            <div className="overflow-hidden rounded-lg shadow-lg bg-white/80 backdrop-blur-lg border border-white/20">
              <div className="overflow-auto" style={{ maxHeight: '60vh' }}>
                <div className="sticky top-0 z-10 bg-gradient-to-r from-cyan-600 to-cyan-600 text-white">
                  <div className="flex">
                    {ARCHIVE_COLUMNS.map(({ key, label, width }) => (
                      <div
                        key={key}
                        className="border-r border-gray-200 px-2 sm:px-3 py-1 sm:py-2 font-semibold text-left cursor-pointer flex items-center relative whitespace-pre-line"
                        style={{ width }}
                        onClick={() => sortData(key === 'alarm_generated_time' ? 'timestamp' : key)}
                      >
                        {label}
                        {sortConfig.key === key &&
                          (sortConfig.direction === 'asc' ? (
                            <ArrowUp size={16} className="inline ml-1" />
                          ) : (
                            <ArrowDown size={16} className="inline ml-1" />
                          ))}
                        <div
                          className="absolute right-0 top-0 h-full w-2 cursor-ew-resize bg-gray-500"
                          onMouseDown={(e) => startResizing(e, key)}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {isLoading ? (
                  <div className="flex items-center justify-center p-8">Fetching...</div>
                ) : tableData.length > 0 ? (
                  <div>
                    {tableData.map((row) => (
                      <div
                        key={row.id}
                        className="flex border-b border-gray-200 hover:bg-gray-100"
                        title={row.status}
                      >
                        <div className="px-2 py-1 truncate border-r border-gray-200 text-sm text-gray-700" style={{ width: columnWidths.s_no }}>{(currentPage - 1) * itemsPerPage + tableData.indexOf(row) + 1}</div>
                        <div className="px-2 py-1 truncate border-r border-gray-200 text-sm text-gray-700" style={{ width: columnWidths.station_name }}>{row.node_name || 'Unknown'}</div>
                        <div className="px-2 py-1 truncate border-r border-gray-200 text-sm text-gray-700" style={{ width: columnWidths.device_type }}>{row.model || 'Unknown'}</div>
                        <div className="px-2 py-1 truncate border-r border-gray-200 text-sm text-gray-700" style={{ width: columnWidths.port_no }}>{row.alarm_id || 'N/A'}</div>
                        <div className="px-2 py-1 truncate border-r border-gray-200 text-sm flex items-center space-x-2" style={{ width: columnWidths.port_status }}>
                          <span
                            className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                              ['down', 'off', 'fail', 'unreachable', 'invalid ip'].includes(
                                row.status?.trim().toLowerCase()
                              )
                                ? 'bg-red-100 text-red-600'
                                : ['up', 'on', 'alive'].includes(
                                    row.status?.trim().toLowerCase()
                                  )
                                ? 'bg-green-100 text-green-600'
                                : 'bg-gray-100 text-gray-600'
                            }`}
                          >
                            {getStatusIcon(row.status)}
                            <span className="ml-1">{row.status || 'N/A'}</span>
                          </span>
                        </div>
                        <div className="px-2 py-1 truncate border-r border-gray-200 text-sm text-gray-700" style={{ width: columnWidths.connected_to }}>{row.connected_to || 'N/A'}</div>
                        <div className="px-2 py-1 truncate border-r border-gray-200 text-sm text-gray-700" style={{ width: columnWidths.nw_ring }}>{row.nw_ring || 'N/A'}</div>
                        <div className="px-2 py-1 truncate border-r border-gray-200 text-sm text-gray-700" style={{ width: columnWidths.ip_address }}>{row.ip_address || 'N/A'}</div>
                        <div className="px-2 py-1 truncate border-r border-gray-200 text-sm text-gray-700" style={{ width: columnWidths.alarm_generated_time }}>{formatAlarmTime(row.alarm_generated_time)}</div>
                        <div className="px-2 py-1 truncate border-r border-gray-200 text-sm text-gray-700" style={{ width: columnWidths.alarm_closed_time }}>{row.alarm_closed_time ? formatAlarmTime(row.alarm_closed_time) : (String(row.status || '').toUpperCase() === 'DOWN' ? 'Awaiting recovery' : '')}</div>
                        <div className="px-2 py-1 truncate border-r border-gray-200 text-sm text-gray-700" style={{ width: columnWidths.duration }}>{formatAlarmDuration(row.alarm_duration_time)}</div>
                        <div className="px-2 py-1 truncate border-r border-gray-200 text-sm text-gray-700" style={{ width: columnWidths.archived_at }}>{row.archived_at ? format(new Date(row.archived_at), 'yyyy-MM-dd HH:mm:ss') : 'N/A'}</div>
                      </div>
                    ))}

                    {totalPages > 1 && (
                      <div className="flex flex-col sm:flex-row justify-between items-center p-4 bg-white/80 backdrop-blur-lg border-t border-gray-200">
                        <button
                          onClick={() =>
                            setCurrentPage((prev) => {
                              const p = Math.max(prev - 1, 1);
                              if (p !== prev) fetchAlarms(p);
                              return p;
                            })
                          }
                          disabled={currentPage === 1}
                          className="flex items-center gap-2 px-4 py-2 bg-white text-blue-600 border border-blue-200 rounded-xl font-medium hover:bg-cyan-50 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto"
                        >
                          <ChevronLeft size={16} /> Previous
                        </button>
                        <span className="text-sm text-gray-600">
                          Page {currentPage} of {totalPages}
                        </span>
                        <button
                          onClick={() =>
                            setCurrentPage((prev) => {
                              const p = Math.min(prev + 1, totalPages);
                              if (p !== prev) fetchAlarms(p);
                              return p;
                            })
                          }
                          disabled={currentPage === totalPages}
                          className="flex items-center gap-2 px-4 py-2 bg-white text-blue-600 border border-blue-200 rounded-xl font-medium hover:bg-cyan-50 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto"
                        >
                          Next <ChevronRight size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-center p-8">
                    {isFilterApplied
                      ? 'No Data Found'
                      : 'Please apply filters to view data'}
                  </div>
                )}
              </div>
            </div>
          </motion.div>

          {/* Delete Modal */}
          {showDeleteModal && (
            <Draggable>
              <div className="fixed inset-0 flex items-center justify-center z-50 cursor-move">
                <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-6 max-w-md w-full mx-4 shadow-xl border border-white/30">
                  <h2 className="text-base font-semibold text-gray-900 mb-3">
                    Confirm Deletion
                  </h2>

                  <p className="text-gray-700 text-sm mb-4">
                    <strong className="text-red-600">WARNING:</strong> This will
                    permanently delete <strong>{totalAlarmsCount}</strong> archived
                    alarm(s)
                    {categoryFilter ? ` from ${categoryFilter}` : ''}.
                  </p>

                  <div className="text-xs text-gray-700 mb-4 leading-relaxed bg-gray-50 border border-gray-200 rounded-xl p-3">
                    <div>
                      <strong>Date Range:</strong>{' '}
                      {tableStartDate
                        ? format(tableStartDate, 'dd/MM/yyyy HH:mm')
                        : 'N/A'}{' '}
                      →{' '}
                      {tableEndDate
                        ? format(tableEndDate, 'dd/MM/yyyy HH:mm')
                        : 'N/A'}
                    </div>
                    <div>
                      <strong>Node:</strong> {nodeNameFilter || 'All'}
                    </div>
                    <div>
                      <strong>Category:</strong> {categoryFilter || 'All'}
                    </div>
                  </div>

                  <div className="bg-yellow-50 border border-yellow-300 rounded-xl p-3 mb-4 text-sm text-yellow-800">
                    <strong>Note:</strong> This action will delete{' '}
                    <em>all matching alarms</em> within the selected filters,
                    including those <strong>not visible on the current page</strong>.
                  </div>

                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Your Password:
                  </label>
                  <input
                    type="password"
                    value={userPassword}
                    onChange={(e) => setUserPassword(e.target.value)}
                    onKeyDown={handlePasswordKeyDown}
                    className="w-full p-2 border border-gray-300 rounded-md mb-4 focus:outline-none focus:ring-2 focus:ring-red-600"
                    placeholder="Enter your password"
                    disabled={isDeleting}
                    ref={passwordInputRef}
                  />

                  <label className="flex items-center mb-5">
                    <input
                      type="checkbox"
                      checked={isConfirmed}
                      onChange={(e) => setIsConfirmed(e.target.checked)}
                      className="cursor-pointer mr-2 accent-red-600"
                      disabled={isDeleting}
                    />
                    <span className="text-sm text-gray-700">
                      I confirm the deletion of the above alarms.
                    </span>
                  </label>

                  <div className="flex justify-end space-x-2">
                    <button
                      onClick={() => {
                        setShowDeleteModal(false);
                        setUserPassword('');
                        setIsConfirmed(false);
                      }}
                      className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-all duration-200 cursor-pointer"
                      disabled={isDeleting}
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleDeleteAlarms}
                      className={`px-4 py-2 bg-red-700 text-white rounded-xl font-medium hover:bg-red-800 transition-all duration-200 flex items-center ${
                        isDeleting ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                      }`}
                      disabled={isDeleting}
                    >
                      {isDeleting ? 'Deleting...' : 'Delete'}
                    </button>
                  </div>
                </div>
              </div>
            </Draggable>
          )}

          {/* Export Limit Modal */}
          {showExportLimitModal && (
            <Draggable>
              <div className="fixed inset-0 flex items-center justify-center z-50 cursor-move">
                <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl border border-gray-200">
                  <h2 className="text-lg font-semibold text-gray-900 mb-2 flex items-center">
                    ⚠️ Export Limit Reached
                  </h2>

                  <p className="text-gray-700 text-sm mb-4">
                    Found{' '}
                    <span className="font-semibold text-red-600">
                      {exportTotalCount.toLocaleString()}
                    </span>{' '}
                    alarms — that’s over the <strong>10,000</strong> limit.
                  </p>

                  <div className="bg-gray-50 rounded-xl p-3 mb-4 text-sm text-gray-800 border border-gray-200">
                    <div>
                      <span className="font-medium">Date Range:</span>{' '}
                      {tableStartDate
                        ? format(new Date(tableStartDate), 'dd/MM/yyyy HH:mm')
                        : 'N/A'}{' '}
                      →{' '}
                      {tableEndDate
                        ? format(new Date(tableEndDate), 'dd/MM/yyyy HH:mm')
                        : 'N/A'}
                    </div>
                    <div>
                      <span className="font-medium">Node:</span>{' '}
                      {nodeNameFilter || 'All Nodes'}
                    </div>
                    <div>
                      <span className="font-medium">Category:</span>{' '}
                      {categoryFilter || 'All'}
                    </div>
                  </div>

                  <p className="text-gray-600 text-sm mb-5 leading-relaxed">
                    You can only export up to <strong>10,000 alarms</strong> at a
                    time. Would you like to continue and export just the first
                    10,000 alarms?
                  </p>

                  <div className="flex justify-end space-x-2">
                    <button
                      onClick={handleExportCancel}
                      className="px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-all duration-200 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleExportProceed}
                      className="px-4 py-2 text-sm bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-all duration-200 cursor-pointer"
                    >
                      Export 10,000
                    </button>
                  </div>
                </div>
              </div>
            </Draggable>
          )}
        </div>
      </div>
    </div>
  );
};

export default ArchiveAlarms;

// import React, { useEffect, useState, useRef } from 'react';
// import { saveAs } from 'file-saver';
// import axios from 'axios';
// import { useNavigate } from 'react-router-dom';
// import { API_BASE_URL } from '../config';
// import { startOfDay, endOfDay, format, subDays, startOfMonth } from 'date-fns';
// import { motion } from 'framer-motion';
// import { toast } from 'react-toastify';
// import DashboardSidebar from './DashboardSidebar';
// import {
//   RefreshCw,
//   Download,
//   ChevronLeft,
//   ChevronRight,
//   ArrowUp,
//   ArrowDown,
//   Trash2,
//   Archive,
// } from 'react-feather';
// import { AlertTriangle, CheckCircle } from 'lucide-react';

// import _ from 'lodash';
// import Draggable from 'react-draggable';
// import ExcelJS from 'exceljs';
// import CompanyLogo from '../assets/logo1.png';

// const ArchiveAlarms = ({ userName, isAdmin }) => {
//   const [tableData, setTableData] = useState([]);
//   const [tableStartDate, setTableStartDate] = useState(null);
//   const [tableEndDate, setTableEndDate] = useState(null);
//   const [currentPage, setCurrentPage] = useState(1);
//   const [totalPages, setTotalPages] = useState(1);
//   const [totalAlarmsCount, setTotalAlarmsCount] = useState(0);
//   const [nodeNameFilter, setNodeNameFilter] = useState('');
//   const [categoryFilter, setCategoryFilter] = useState('Optical');
//   const [nodeNames, setNodeNames] = useState([]);
//   const [isFilterApplied, setIsFilterApplied] = useState(false);
//   const [isLoading, setIsLoading] = useState(false);
//   const [isDeleting, setIsDeleting] = useState(false);
//   const [showDeleteModal, setShowDeleteModal] = useState(false);
//   const [userPassword, setUserPassword] = useState('');
//   const [isConfirmed, setIsConfirmed] = useState(false);
//   const [sortConfig, setSortConfig] = useState({
//     key: 'timestamp',
//     direction: 'desc',
//   });
//   const [presetFilter, setPresetFilter] = useState('');
//   const [columnWidths, setColumnWidths] = useState({
//     node_name: '14%',
//     model: '12%',
//     // station_id: '5%',
//     ip_address: '14%',
//     location: '10%',
//     alarm_id: '12%',
//     status: '8%',
//     timestamp: '16%',
//     archived_at: '16%',
//   });
 
//   const [isResizing, setIsResizing] = useState(null);
//   const [appliedFilters, setAppliedFilters] = useState({
//     nodeName: '',
//     category: 'Optical',
//     startDate: null,
//     endDate: null,
//   });
//   const resizeRef = useRef({ column: null, startX: 0, startWidth: 0 });
//   const passwordInputRef = useRef(null);
//   const navigate = useNavigate();
//   const itemsPerPage = 500;
//   const [showExportLimitModal, setShowExportLimitModal] = useState(false);
//   const [exportTotalCount, setExportTotalCount] = useState(0);

//   const effectiveIsAdmin =
//     typeof isAdmin === 'boolean'
//       ? isAdmin
//       : localStorage.getItem('isAdmin') === '1' ||
//         localStorage.getItem('isAdmin') === 'true';

//   const debouncedSaveFilters = useRef(
//     _.debounce((filters) => {
//       localStorage.setItem('archiveAlarmTableFilters', JSON.stringify(filters));
//     }, 500)
//   ).current;

//   useEffect(() => {
//     if (!effectiveIsAdmin) {
//       toast.warn('Access restricted to admin users only');
//       return;
//     }
//     const saved = JSON.parse(localStorage.getItem('archiveAlarmTableFilters') || '{}');
//     if (saved.startDate) setTableStartDate(new Date(saved.startDate));
//     if (saved.endDate) setTableEndDate(new Date(saved.endDate));
//     if (saved.nodeNameFilter) setNodeNameFilter(saved.nodeNameFilter);
//     if (saved.categoryFilter) setCategoryFilter(saved.categoryFilter || 'Optical');

//     fetchNodeNames();

//     return () => {
//       debouncedSaveFilters.cancel();
//     };
//   }, [effectiveIsAdmin]);

//   useEffect(() => {
//     debouncedSaveFilters({
//       startDate: tableStartDate?.toISOString(),
//       endDate: tableEndDate?.toISOString(),
//       nodeNameFilter,
//       categoryFilter,
//       presetFilter,
//     });
//   }, [tableStartDate, tableEndDate, nodeNameFilter, categoryFilter, presetFilter]);

//   useEffect(() => {
//     if (!tableStartDate || !tableEndDate || tableEndDate < tableStartDate) {
//       setIsFilterApplied(false);
//     }
//   }, [tableStartDate, tableEndDate]);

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

//   useEffect(() => {
//     if (showDeleteModal && passwordInputRef.current) {
//       passwordInputRef.current.focus();
//     }
//   }, [showDeleteModal]);

//   const fetchNodeNames = async () => {
//     try {       
//       const response = await axios.get(`${API_BASE_URL}/api/archivednodeNames`, {
//         headers: { 'Content-Type': 'application/json' },
//         withCredentials: true,
//       });
//      // console.log("response",response.data);
//       const uniqueNodeNames = [...new Set(response.data || [])].filter(
//         (name) => name.toLowerCase() !== 'all nodes'
//       );
//       setNodeNames(uniqueNodeNames);
//     } catch (error) {
//       console.error('Error fetching node names:', error);
//       if (error.response?.status === 401) {
//         localStorage.removeItem('isAdmin');
//         navigate('/login?sessionExpired=true', { replace: true });
//       } else {
//         console.error('Failed to fetch node names');
//       }
//     }
//   };

//   const formatDateForBackend = (date) => {
//     if (!date) return null;
//     return format(new Date(date), 'yyyy-MM-dd HH:mm:ss');
//   };

//   const fetchAlarms = async (page = currentPage) => {
//     if (!effectiveIsAdmin) return;
//     setIsLoading(true);

//     const categoryMap = {
//       Optical: 'optical',
//       Rasta: 'rasta',
//       IO: 'io',
//       Slot: 'slotstatus',
//       Health: 'health',
//       ForcePickup: 'forcepickup',
//       All: 'all',
//     };
//     const category = categoryMap[categoryFilter] || categoryFilter.toLowerCase();

//     try {
//       const params = {
//         nodeName: nodeNameFilter || undefined,
//         fromDate: tableStartDate ? formatDateForBackend(tableStartDate) : undefined,
//         toDate: tableEndDate ? formatDateForBackend(tableEndDate) : undefined,
//         page,
//         pageSize: itemsPerPage,
//         sortBy: sortConfig.key,
//         sortOrder: sortConfig.direction.toUpperCase(),
//       };

//       let allAlarms = [];
//       let totalRecords = 0;
//       let totalPagesResult = 1;

//         const response = await axios.get(`${API_BASE_URL}/api/archive-alarms`, {
//           params,
//           headers: { 'Content-Type': 'application/json' },
//           withCredentials: true,
//         });

//         allAlarms = (response.data?.alarms || []).map((alarm) => ({
//           ...alarm,
//           category: categoryFilter,
//         }));
//         totalRecords = response.data.totalRecords || 0;
//         totalPagesResult = response.data.totalPages || 1;
  

//       setTableData(allAlarms);
//       setTotalPages(totalPagesResult);
//       setTotalAlarmsCount(totalRecords);
//       setAppliedFilters({
//         nodeName: nodeNameFilter || '',
//         category: categoryFilter,
//         startDate: tableStartDate ? formatDateForBackend(tableStartDate) : null,
//         endDate: tableEndDate ? formatDateForBackend(tableEndDate) : null,
//       });
//       if (allAlarms.length === 0) {
//         toast.info('No archived alarms found for the selected filters');
//       }
//     } catch (error) {
//       console.error('Error fetching archived alarms:', error);
//       if (error.response?.status === 401) {
//         localStorage.removeItem('isAdmin');
//         navigate('/login?sessionExpired=true', { replace: true });
//       } else {
//         setTableData([]);
//         toast.error('Failed to fetch archived alarms');
//       }
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   const handleDeleteAlarms = async () => {
//     if (!userPassword) {
//       toast.warn('Please enter your password to proceed.');
//       return;
//     }
//     if (!isConfirmed) {
//       toast.warn('Please confirm the deletion by checking the box.');
//       return;
//     }

//     console.log("delete.............");
//     setIsDeleting(true);
//     try {
     
//       const response = await fetch(`${API_BASE_URL}/api/archive-alarms`, {
//         method: 'DELETE',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify({
//           name: nodeNameFilter || undefined,
//           fromDate: tableStartDate ? formatDateForBackend(tableStartDate) : null,
//           toDate: tableEndDate ? formatDateForBackend(tableEndDate) : null,
//           userId: userName,
//           password: userPassword,
//         }),
//         credentials: 'include',
//       });

//       const data = await response.json();
//       if (response.ok) {
//         toast.success(`${data.deletedCount || 0} archived alarms deleted successfully`);
//         setTableData([]);
//         setTotalAlarmsCount(0);
//         setIsFilterApplied(false);
//         setShowDeleteModal(false);
//         setUserPassword('');
//         setIsConfirmed(false);
//         setAppliedFilters({
//           nodeName: '',
//           category: categoryFilter,
//           startDate: null,
//           endDate: null,
//         });
//       } else {
//         if (response.status === 401) {
//           toast.error(data.message || 'Invalid password.');
//           setUserPassword('');
//           passwordInputRef.current?.focus();
//         } else {
//           toast.error(data.message || 'Failed to delete archived alarms');
//         }
//       }
//     } catch (error) {
//       toast.error('Failed to delete archived alarms');
//     } finally {
//       setIsDeleting(false);
//     }
//   };

//   const deleteAlarmsByFilter = () => {
//     if (!isFilterApplied || !tableStartDate || !tableEndDate) {
//       toast.warn('Please apply valid filters before deleting alarms.');
//       return;
//     }
//     setShowDeleteModal(true);
//   };

//   const handlePasswordKeyDown = (e) => {
//     e.stopPropagation();
//   };


//    const exportToExcel = async (proceed = false) => {
//     if (!isFilterApplied || !tableStartDate || !tableEndDate) {
//       toast.warn('Please apply valid filters before exporting alarms.');
//       return;
//     }

//     const toastId = toast.loading('Exporting archived alarms to Excel...');
//     try {
//       // const categoryMap = {
//       //   Optical: 'optical',
//       //   Rasta: 'rasta',
//       //   IO: 'io',
//       //   Slot: 'slotstatus',
//       //   Health: 'health',
//       //   All: 'all',
//       // };
//     //  const category = categoryMap[categoryFilter] || categoryFilter?.toLowerCase() || 'All';

//       const params = {
//         status: 'all',
//         proceed: proceed ? 'true' : 'false',
//         nodeName: nodeNameFilter || undefined,
//         fromDate: tableStartDate ? formatDateForBackend(tableStartDate) : undefined,
//         toDate: tableEndDate ? formatDateForBackend(tableEndDate) : undefined,
//       };

//       // console.log('Export API Call:', {
//       //   url: `${API_BASE_URL}/api/archive-alarms/${category}/export`,
//       //   params,
//       // });

//    //   console.log("api/archive-alarms/export..........");
//       const response = await axios.get(`${API_BASE_URL}/api/archive-alarms/export`, {
//         params,
//         headers: { 'Content-Type': 'application/json' },
//         withCredentials: true,
//       });
// //console.log('response..............',response);
//       // console.log('Export API Response:', {
//       //   alarmCount: response.data.alarms?.length || 0,
//       //   totalCount: response.data.totalCount,
//       //   limitExceeded: response.data.limitExceeded,
//       // });

//       if (response.data.limitExceeded) {
//         // console.log('Limit Exceeded Detected:', {
//         //   totalCount: response.data.totalCount,
//         //   limitExceeded: response.data.limitExceeded,
//         // });
//         setExportTotalCount(response.data.totalCount || 0);
//         setShowExportLimitModal(true);
//         toast.update(toastId, {
//           render: 'Export limit exceeded',
//           type: 'warning',
//           isLoading: false,
//           autoClose: 3000,
//         });
//         return;
//       }

//       // let dataToExport = (response.data.alarms || []).map((alarm) => ({
//       //   ...alarm,
//       //   category: category === 'all' ? alarm.category : categoryFilter || 'All',
//       // }));

//       let dataToExport = (response.data.alarms || []).map(alarm => ({ ...alarm }));

//        console.log('Data to Export:', dataToExport.length);

//       if (dataToExport.length === 0) {
//         toast.update(toastId, {
//           render: 'No archived alarms to export',
//           type: 'info',
//           isLoading: false,
//           autoClose: 3000,
//         });
//         return;
//       }

//       // === Create Workbook & Worksheet ===
//       const workbook = new ExcelJS.Workbook();
//       const worksheet = workbook.addWorksheet('Archived Alarms');

//       // Track current row
//       let currentRow = 1;

//       // === Add Company Logo ===
//       const responseImg = await fetch(CompanyLogo);
//       const imageBlob = await responseImg.blob();
//       const imageBuffer = await imageBlob.arrayBuffer();

//       const imageId = workbook.addImage({
//         buffer: imageBuffer,
//         extension: 'png',
//       });

//       worksheet.mergeCells('A1:D6');
//       worksheet.addImage(imageId, {
//         tl: { col: 0, row: 0 },
//         br: { col: 4, row: 6 },
//         editAs: 'oneCell',
//       });
//       currentRow = 7;

//       // === Title Row (below logo) ===
//       const titleRow = worksheet.addRow(['NMS Archived Alarm Report']);
//       titleRow.getCell(1).font = { bold: true, size: 14 };
//       worksheet.mergeCells(`A${currentRow}:D${currentRow}`);
//       currentRow++;
//       worksheet.addRow([]);
//       currentRow++;

//       // === Report Details ===
//       const reportDetails = [
//         { key: 'Company Name', value: 'Team Engineers Advanced Technologies India Pvt Ltd' },
//         { key: 'Product', value: 'NMS' },
//         { key: 'Excel Generated Time', value: format(new Date(), 'yyyy-MM-dd HH:mm:ss') },
//         { key: 'Exported By', value: userName || 'Unknown' },
//         { key: 'Export Date', value: format(new Date(), 'yyyy-MM-dd HH:mm:ss') },
//        // { key: 'Category', value: categoryFilter || 'All' },
//         {
//           key: 'Date Range',
//           value: tableStartDate && tableEndDate
//             ? `${format(new Date(tableStartDate), 'yyyy-MM-dd HH:mm:ss')} to ${format(new Date(tableEndDate), 'yyyy-MM-dd HH:mm:ss')}`
//             : 'N/A',
//         },
//         { key: 'Node Name', value: nodeNameFilter || 'All Nodes' },
//       ];

//       // const categoryColors = {
//       //   Optical: 'FFFFF59D', // Yellow
//       //   Rasta: 'FF90CAF9', // Blue
//       //   IO: 'FFE1BEE7', // Purple
//       //   Slot: 'FFA5D6A7', // Green
//       //   Health: 'FF80DEEA', // Cyan
//       // };

//       reportDetails.forEach((item) => {
//         const row = worksheet.addRow([item.key, item.value]);
//         row.getCell(1).font = { bold: true };
//         row.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E0E0' } };
//         row.getCell(2).font = { bold: true };
//         // if (item.key === 'Category' && categoryColors[item.value]) {
//         //   row.getCell(2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: categoryColors[item.value] } };
//         // }
//         currentRow++;
//       });

//       worksheet.addRow([]);
//       currentRow++;
//  console.log('834.....', );
//       // === Status Color Legend ===
//       const statusColors = [
//         { status: 'Down/Off/Fail/Unreachable/Invalid IP', color: 'FFEF5350', description: 'Red - Indicates critical status' },
//         { status: 'Up/On/Alive', color: 'FF66BB6A', description: 'Green - Indicates normal status' },
//       ];

//       const statusLegendHeader = worksheet.addRow(['Status Color Legend', '']);
//       statusLegendHeader.eachCell((cell) => {
//         cell.font = { bold: true };
//         cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E0E0' } };
//       });
//       worksheet.mergeCells(`A${currentRow}:B${currentRow}`);
//       currentRow++;

//       statusColors.forEach((item) => {
//         const row = worksheet.addRow([item.status, item.description]);
//         row.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: item.color } };
//         currentRow++;
//       });
//  console.log('854.....', );
//       worksheet.addRow([]);
//       currentRow++;

//       // === Category Color Legend ===
//       // const categoryLegend = [
//       //   { category: 'Optical', color: 'FFFFF59D', description: 'Yellow' },
//       //   { category: 'Rasta', color: 'FF90CAF9', description: 'Blue' },
//       //   { category: 'IO', color: 'FFE1BEE7', description: 'Purple' },
//       //   { category: 'Slot', color: 'FFA5D6A7', description: 'Green' },
//       //   { category: 'Health', color: 'FF80DEEA', description: 'Cyan' },
//       // ];

//       // const categoryLegendHeader = worksheet.addRow(['Category Color Legend', '']);
//       // categoryLegendHeader.eachCell((cell) => {
//       //   cell.font = { bold: true };
//       //   cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E0E0' } };
//       // });
//       // worksheet.mergeCells(`A${currentRow}:B${currentRow}`);
//       // currentRow++;

//       // categoryLegend.forEach((item) => {
//       //   const row = worksheet.addRow([item.category, item.description]);
//       //   row.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: item.color } };
//       //   currentRow++;
//       // });

//       worksheet.addRow([]);
//       currentRow++;

//       // === Alarm Table Header ===
//       worksheet.columns = [
//         { key: 'node_name', width: 25 },
//         { key: 'type', width: 20 },
//       //  { key: 'alarm_id', width: 12 },
//         { key: 'ip_address', width: 15 },
//         { key: 'location', width: 15 },
//         { key: 'alarm_id', width: 20 },
//         { key: 'status', width: 15 },
//         { key: 'timestamp', width: 25 },
//         { key: 'archived_at', width: 25 },
//       ];

//       const headerRow = worksheet.addRow([
//         'Name',
//         'Type',
//        // 'Id',
//         'IP Address',
//         'location',
//         'AlarmId',
//         'Status',
//         'Timestamp',
//         'Archived At',
//       ]);
//       headerRow.eachCell((cell) => {
//         cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
//         cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF000000' } };
//       });

//       worksheet.autoFilter = {
//         from: { row: headerRow.number, column: 1 },
//         to: { row: headerRow.number, column: 9 },
//       };
//       currentRow++;
//  console.log('918.....', );
//       // === Alarm Data ===
//       dataToExport.forEach((row) => {
//         const newRow = worksheet.addRow({
//           node_name: row.node_name || 'Unknown',
//           type: row.type || 'Unknown',
//         //  station_id: row.station_id || 'N/A',
//           ip_address: row.ip_address || 'N/A',
//           // category: row.category || 'N/A',
//            location: row.location || 'N/A',
//           alarm_id: row.alarm_id || 'N/A',
//           status: row.status || 'N/A',
//           timestamp: row.timestamp
//             ? format(new Date(row.timestamp), 'yyyy-MM-dd HH:mm:ss')
//             : 'N/A',
//           archived_at: row.archived_at
//             ? format(new Date(row.archived_at), 'yyyy-MM-dd HH:mm:ss')
//             : 'N/A',
//         });

//         const normalizedStatus = row.status?.trim().toLowerCase();
//         if (['down', 'off', 'fail', 'unreachable', 'invalid ip'].includes(normalizedStatus)) {
//           newRow.getCell('status').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEF5350' } };
//         } else if (['up', 'on', 'alive'].includes(normalizedStatus)) {
//           newRow.getCell('status').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF66BB6A' } };
//         }
//         console.log('944.....', );
//         // if (categoryColors[row.category]) {
//         //   newRow.getCell('category').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: categoryColors[row.category] } };
//         // }
//         currentRow++;
//       });

//       const buffer = await workbook.xlsx.writeBuffer();
//       saveAs(new Blob([buffer]), `archive_alarms_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
//       toast.update(toastId, {
//         render: `Exported ${dataToExport.length} archived alarms`,
//         type: 'success',
//         isLoading: false,
//         autoClose: 3000,
//       });
//     } catch (error) {
//       console.error('Export Error:', {
//         message: error.message,
//         response: error.response?.data,
//         status: error.response?.status,
//       });
//       let errorMessage = 'Failed to export archived alarms';
//       if (error.response) {
//         if (error.response.status === 400 && error.response.data.limitExceeded) {
//           // console.log('Limit Exceeded in Error Response:', {
//           //   totalCount: error.response.data.totalCount,
//           //   limitExceeded: error.response.data.limitExceeded,
//           // });
//           setExportTotalCount(error.response.data.totalCount || 0);
//           setShowExportLimitModal(true);
//           toast.update(toastId, {
//             render: 'Export limit exceeded',
//             type: 'warning',
//             isLoading: false,
//             autoClose: 3000,
//           });
//           return;
//         }
//         if (error.response.status === 401) {
//           localStorage.removeItem('isAdmin');
//           navigate('/login?sessionExpired=true', { replace: true });
//         }
//         errorMessage = error.response.data.message || `Failed to export archived alarms: Server responded with ${error.response.status}`;
//       } else if (error.request) {
//         errorMessage = 'Failed to export archived alarms: No response from server';
//       } else {
//         errorMessage = `Failed to export archived alarms: ${error.message}`;
//       }
//       toast.update(toastId, {
//         render: errorMessage,
//         type: 'error',
//         isLoading: false,
//         autoClose: 5000,
//       });
//     }
//   };

//   const handleExportCancel = () => {
//     setShowExportLimitModal(false);
//     setExportTotalCount(0);
//   };

//   const handleExportProceed = () => {
//     setShowExportLimitModal(false);
//     exportToExcel(true);
//   };

//   const handleApplyFilter = () => {
//     if (!tableStartDate || !tableEndDate) {
//       toast.warn('Please select both From and To dates.');
//       return;
//     }
//     if (tableEndDate < tableStartDate) {
//       toast.warn('End date cannot be before start date.');
//       return;
//     }
//     setIsFilterApplied(true);
//     setCurrentPage(1);
//     fetchAlarms(1);
//   };

//   const handleResetAll = () => {
//     setTableStartDate(null);
//     setTableEndDate(null);
//     setNodeNameFilter('');
//     setCategoryFilter('Optical');
//     setPresetFilter('');
//     setIsFilterApplied(false);
//     setTableData([]);
//     setCurrentPage(1);
//     setTotalPages(1);
//     setTotalAlarmsCount(0);
//     setSortConfig({ key: 'timestamp', direction: 'desc' });
//     setAppliedFilters({ nodeName: '', category: 'Optical', startDate: null, endDate: null });
//   };

//   const handlePresetChange = (e) => {
//     const value = e.target.value;
//     setPresetFilter(value);
//     const today = new Date();
//     today.setHours(23, 59, 59, 999);

//     if (value === 'today') {
//       setTableStartDate(startOfDay(today));
//       setTableEndDate(endOfDay(today));
//     } else if (value === 'last7') {
//       setTableStartDate(startOfDay(subDays(today, 6)));
//       setTableEndDate(endOfDay(today));
//     } else if (value === 'thisMonth') {
//       setTableStartDate(startOfDay(startOfMonth(today)));
//       setTableEndDate(endOfDay(today));
//     } else {
//       setTableStartDate(null);
//       setTableEndDate(null);
//     }
//     setTableData([]);
//     setIsFilterApplied(false);
//   };

//   const handleCategoryChange = (e) => {
//     setCategoryFilter(e.target.value);
//     setCurrentPage(1);
//     setTableData([]);
//     setIsFilterApplied(false);
//   };

//   const handleNodeNameChange = (e) => {
//     setNodeNameFilter(e.target.value);
//     setCurrentPage(1);
//     setTableData([]);
//     setIsFilterApplied(false);
//   };

//   const handleStartDateChange = (e) => {
//     setTableStartDate(e.target.value ? new Date(e.target.value) : null);
//     setPresetFilter('');
//     setTableData([]);
//     setIsFilterApplied(false);
//   };

//   const handleEndDateChange = (e) => {
//     setTableEndDate(e.target.value ? new Date(e.target.value) : null);
//     setPresetFilter('');
//     setTableData([]);
//     setIsFilterApplied(false);
//   };

//   const sortData = (key) => {
//     let direction = sortConfig.key === key && sortConfig.direction === 'asc' ? 'desc' : 'asc';
//     if (key === 'timestamp' && sortConfig.key !== key) direction = 'desc';
//     setSortConfig({ key, direction });
//     setTableData(prev =>
//       [...prev].sort((a, b) => {
//         if (key === 'timestamp' || key === 'archived_at') {
//           const dateA = a[key] ? new Date(a[key]) : new Date(0);
//           const dateB = b[key] ? new Date(b[key]) : new Date(0);
//           return direction === 'asc' ? dateA - dateB : dateB - dateA;
//         }
//         return direction === 'asc'
//           ? String(a[key] || '').localeCompare(String(b[key] || ''))
//           : String(b[key] || '').localeCompare(String(a[key] || ''));
//       })
//     );
//   };

//   const startResizing = (e, columnKey) => {
//     e.preventDefault();
//     const columnElement = e.target.parentElement;
//     const startWidth = columnElement.offsetWidth;
//     setIsResizing(columnKey);
//     resizeRef.current = { column: columnElement, startX: e.clientX, startWidth };
//   };

//   const getStatusIcon = (status) => {
//     if (!status) return null;
//     const s = status.toLowerCase();
//     if (['down', 'off', 'fail', 'unreachable', 'invalid ip'].includes(s)) {
//       return <AlertTriangle size={16} className="text-red-600" />;
//     }
//     if (['up', 'on', 'alive'].includes(s)) {
//       return <CheckCircle size={16} className="text-green-600" />;
//     }
//     return null;
//   };

//   const isFilterUnchanged =
//     nodeNameFilter === appliedFilters.nodeName &&
//     categoryFilter === appliedFilters.category &&
//     (tableStartDate ? formatDateForBackend(tableStartDate) : null) === appliedFilters.startDate &&
//     (tableEndDate ? formatDateForBackend(tableEndDate) : null) === appliedFilters.endDate;

//   const startAlarm = (currentPage - 1) * itemsPerPage + 1;
//   const endAlarm = Math.min(currentPage * itemsPerPage, totalAlarmsCount);

//   if (!effectiveIsAdmin) {
//     return (
//       <div className="h-screen flex items-center justify-center bg-gray-100 text-black">
//         <h1 className="text-2xl font-bold text-red-600">Access Denied: Admin Required</h1>
//       </div>
//     );
//   }

//   return (
//     <div className="flex min-h-screen">
//       <div className="flex-1 h-screen flex flex-col bg-gray-100 text-black bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
//         <div className="flex-grow p-4 sm:p-6 space-y-6">
//           {/* Header */}
//           <motion.div
//             initial={{ opacity: 0, y: -20 }}
//             animate={{ opacity: 1, y: 0 }}
//             className="bg-white/80 backdrop-blur-lg rounded-2xl shadow-xl border border-white/20 p-6"
//           >
//             <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
//               <div className="space-y-2">
//                 <h1 className="text-4xl font-bold bg-gradient-to-r from-cyan-600 to-cyan-600 bg-clip-text text-transparent flex items-center gap-3">
//                   <div className="p-2 bg-gradient-to-r from-cyan-600 to-cyan-600 rounded-xl">
//                     <Archive className="w-8 h-8 text-white" />
//                   </div>
//                   Archived Alarm Data
//                 </h1>
//                 <div className="flex items-center gap-4 text-sm text-gray-600">
//                   <span>Alarms of deleted nodes</span>
//                 </div>
//               </div>
//               <div className="flex flex-wrap gap-2">
//                   <button
//                     onClick={() => exportToExcel(false)}
//                     className={`flex items-center gap-2 px-4 py-2 bg-white text-cyan-600 border border-purple-200 rounded-xl font-medium transition-all duration-200 cursor-pointer ${
//                       !isFilterApplied || !tableStartDate || !tableEndDate
//                         ? 'opacity-50 cursor-not-allowed'
//                         : 'hover:bg-purple-50'
//                     }`}
//                     disabled={!isFilterApplied || !tableStartDate || !tableEndDate}
//                     aria-label="Export archived alarms to Excel"
//                   >
//                     <Download className="w-4 h-4" />
//                     Export Excel
//                   </button>
//               </div>
//             </div>
//           </motion.div>

//           {/* Filters & Table */}
//           <motion.div
//             initial={{ opacity: 0, y: 20 }}
//             animate={{ opacity: 1, y: 0 }}
//             className="bg-white/80 backdrop-blur-lg rounded-2xl shadow-xl border border-white/20 p-4 sm:p-6"
//           >
//             <div className="border border-gray-200 rounded-lg p-4 bg-gray-50 mb-4">
//               <div className="flex flex-wrap gap-4 items-center">
              
//                 <select
//                   className="px-4 py-2 border border-gray-300 rounded-xl bg-white text-sm text-gray-700 w-full sm:w-40"
//                   value={nodeNameFilter}
//                   onChange={handleNodeNameChange}
//                 >
//                   <option value="">All Nodes</option>
//                   {nodeNames.map(name => <option key={name} value={name}>{name}</option>)}
//                 </select>
//                 <select
//                   className="px-4 py-2 border border-gray-300 rounded-xl bg-white text-sm text-gray-700 w-full sm:w-40"
//                   value={presetFilter}
//                   onChange={handlePresetChange}
//                 >
//                   <option value="">Custom Range</option>
//                   <option value="today">Today</option>
//                   <option value="last7">Last 7 Days</option>
//                   <option value="thisMonth">This Month</option>
//                 </select>
//                 <input
//                   type="datetime-local"
//                   value={tableStartDate ? format(tableStartDate, "yyyy-MM-dd'T'HH:mm") : ''}
//                   onChange={handleStartDateChange}
//                   className="px-4 py-2 border border-gray-300 rounded-xl bg-white text-sm text-gray-700 w-full sm:w-48"
//                 />
//                 <span className="text-gray-500">-</span>
//                 <input
//                   type="datetime-local"
//                   value={tableEndDate ? format(tableEndDate, "yyyy-MM-dd'T'HH:mm") : ''}
//                   onChange={handleEndDateChange}
//                   className="px-4 py-2 border border-gray-300 rounded-xl bg-white text-sm text-gray-700 w-full sm:w-48"
//                 />
//                 <button
//                   onClick={handleApplyFilter}
//                   className="px-4 py-2 bg-gradient-to-r from-cyan-600 to-cyan-600 text-white rounded-xl text-sm hover:shadow-lg transition duration-200 w-full sm:w-auto cursor-pointer"
//                 >
//                   Apply
//                 </button>
//                 <button
//                   onClick={deleteAlarmsByFilter}
//                   className={`px-4 py-2 bg-red-600 text-white rounded-xl text-sm transition duration-200 flex items-center w-full sm:w-auto ${
//                     !isFilterApplied || !isFilterUnchanged || !tableStartDate || !tableEndDate
//                       ? 'opacity-50 cursor-not-allowed'
//                       : 'hover:bg-red-700 cursor-pointer'
//                   }`}
//                   disabled={!isFilterApplied || !isFilterUnchanged || !tableStartDate || !tableEndDate}
//                 >
//                   <Trash2 size={16} className="mr-2" />
//                   Delete
//                 </button>
//                 <button
//                   onClick={handleResetAll}
//                   className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-sm hover:bg-gray-200 transition duration-200 w-full sm:w-auto cursor-pointer"
//                 >
//                   Clear Filters
//                 </button>
//               </div>
//             </div>

//             <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
//               <p className="text-sm text-gray-600 font-bold">
//                 {isFilterApplied && isFilterUnchanged ? (
//                   <>
//                     Showing {startAlarm} - {endAlarm} of {totalAlarmsCount} ({categoryFilter})
//                     {tableStartDate && tableEndDate && (
//                       <> from {format(tableStartDate, 'dd/MM/yyyy HH:mm')} to {format(tableEndDate, 'dd/MM/yyyy HH:mm')}</>
//                     )}
//                     , Node: {nodeNameFilter || 'All Nodes'}
//                   </>
//                 ) : (
//                   'Please click Apply to view the current applied filter data'
//                 )}
//               </p>
//             </div>

//             <div className="overflow-hidden rounded-lg shadow-lg bg-white/80 backdrop-blur-lg border border-white/20">
//               <div className="overflow-auto" style={{ maxHeight: '60vh' }}>
//                 <div className="sticky top-0 z-10 bg-gradient-to-r from-cyan-600 to-cyan-600 text-white">
//                   <div className="flex">
//                     {[
//                     { key: 'node_name', label: 'Name', width: columnWidths.node_name },
//                     { key: 'model', label: 'Model', width: columnWidths.model, mobileHidden: true },
//                     { key: 'ip_address', label: 'IP', width: columnWidths.ip_address, mobileHidden: true },
//                     { key: 'location', label: 'location', width: columnWidths.location },
//                     { key: 'alarm_id', label: 'Port#', width: columnWidths.alarm_id },
//                     { key: 'AlarmName', label: 'Status', width: columnWidths.status },
//                     { key: 'timestamp', label: 'Timestamp', width: columnWidths.timestamp },
//                     { key: 'archived_at', label: 'Archived At', width: columnWidths.archived_at },
                    
//                     ].map(({ key, label, width, mobileHidden }) => (
//                       <div
//                         key={key}
//                         className={`border-r border-gray-200 px-2 sm:px-4 py-1 sm:py-2 font-semibold text-left cursor-pointer flex items-center relative ${mobileHidden ? 'hidden sm:flex' : 'flex'}`}
//                         style={{ width }}
//                         onClick={() => sortData(key)}
//                       >
//                         {label}
//                         {sortConfig.key === key && (
//                           sortConfig.direction === 'asc' ? <ArrowUp size={16} className="inline ml-1" /> : <ArrowDown size={16} className="inline ml-1" />
//                         )}
//                         <div
//                           className="absolute right-0 top-0 h-full w-2 cursor-ew-resize bg-gray-500"
//                           onMouseDown={(e) => startResizing(e, key)}
//                         />
//                       </div>
//                     ))}
//                   </div>
//                 </div>

//                 {isLoading ? (
//                   <div className="flex items-center justify-center p-8">Fetching...</div>
//                 ) : tableData.length > 0 ? (
//                   <div>
//                     {tableData.map(row => (
                     
//                       <div key={row.id} className="flex border-b border-gray-200 hover:bg-gray-100" title={row.status}>
//                         <div className="px-4 py-1 truncate border-r border-gray-200 text-sm text-gray-700" style={{ width: columnWidths.node_name }}>
//                           {row.node_name || 'Unknown'}
//                         </div>
                       
//                          <div className="px-4 py-1 truncate border-r border-gray-200 text-sm text-gray-700 hidden sm:flex" style={{ width: columnWidths.model }}>
//                           {row.model || 'Unknown'}
//                         </div>
                      
//                         <div className="px-4 py-1 truncate border-r border-gray-200 text-sm text-gray-700 hidden sm:flex" style={{ width: columnWidths.ip_address }}>
//                           {row.ip_address || 'N/A'}
//                         </div>
                      
//                         <div className="px-4 py-1 truncate border-r border-gray-200 text-sm text-gray-700" style={{ width: columnWidths.location }}>
//                           {row.location || 'N/A'}
//                         </div>
                        
//                         <div className="px-4 py-1 truncate border-r border-gray-200 text-sm text-gray-700" style={{ width: columnWidths.alarm_id }}>
//                           {row.alarm_id || 'N/A'}
//                         </div>
//                         <div className="px-4 py-1 truncate border-r border-gray-200 text-sm flex items-center space-x-2" style={{ width: columnWidths.status }}>
//                           <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
//                             ['down', 'off', 'fail', 'unreachable', 'invalid ip'].includes(row.status?.trim().toLowerCase())
//                               ? 'bg-red-100 text-red-600'
//                               : ['up', 'on', 'alive'].includes(row.status?.trim().toLowerCase())
//                               ? 'bg-green-100 text-green-600'
//                               : 'bg-gray-100 text-gray-600'
//                           }`}>
//                             {getStatusIcon(row.status)}
//                             <span className="ml-1">{row.status || 'N/A'}</span>
//                           </span>
//                         </div>
//                         <div className="px-4 py-1 truncate border-r border-gray-200 text-sm text-gray-700" style={{ width: columnWidths.timestamp }}>
//                           {row.timestamp ? format(new Date(row.timestamp), 'MMM dd, yyyy HH:mm:ss') : 'N/A'}
//                         </div>
//                         <div className="px-4 py-1 truncate border-r border-gray-200 text-sm text-gray-700" style={{ width: columnWidths.archived_at }}>
//                           {row.archived_at ? format(new Date(row.archived_at), 'MMM dd, yyyy HH:mm:ss') : 'N/A'}
//                         </div>
//                       </div>
//                     ))}
//                     {totalPages > 1 && (
//                       <div className="flex flex-col sm:flex-row justify-between items-center p-4 bg-white/80 backdrop-blur-lg border-t border-gray-200">
//                         <button
//                           onClick={() => setCurrentPage(prev => { const p = Math.max(prev - 1, 1); if (p !== prev) fetchAlarms(p); return p; })}
//                           disabled={currentPage === 1}
//                           className="flex items-center gap-2 px-4 py-2 bg-white text-blue-600 border border-blue-200 rounded-xl font-medium hover:bg-cyan-50 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto"
//                         >
//                           <ChevronLeft size={16} /> Previous
//                         </button>
//                         <span className="text-sm text-gray-600">Page {currentPage} of {totalPages}</span>
//                         <button
//                           onClick={() => setCurrentPage(prev => { const p = Math.min(prev + 1, totalPages); if (p !== prev) fetchAlarms(p); return p; })}
//                           disabled={currentPage === totalPages}
//                           className="flex items-center gap-2 px-4 py-2 bg-white text-blue-600 border border-blue-200 rounded-xl font-medium hover:bg-cyan-50 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto"
//                         >
//                           Next <ChevronRight size={16} />
//                         </button>
//                       </div>
//                     )}
//                   </div>
//                 ) : (
//                   <div className="flex items-center justify-center p-8">
//                     {isFilterApplied ? 'No Data Found' : 'Please apply filters to view data'}
//                   </div>
//                 )}
//               </div>
//             </div>
//           </motion.div>

//           {/* Delete Modal */}
// {showDeleteModal && (
//   <Draggable>
//     <div
//       className="fixed inset-0 flex items-center justify-center z-50 cursor-move"
//       onKeyDown={(e) => {
//         if (e.key === "Escape") {
//           setShowDeleteModal(false);
//           setUserPassword("");
//           setIsConfirmed(false);
//         }
//       }}
//     >
//       <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-6 max-w-md w-full mx-4 shadow-xl border border-white/30">
//         <h2 className="text-base font-semibold text-gray-900 mb-3">
//           Confirm Deletion
//         </h2>

//         <p className="text-gray-700 text-sm mb-4">
//           <strong className="text-red-600">WARNING:</strong> This will
//           permanently delete{" "}
//           <strong>{totalAlarmsCount}</strong> archived alarm(s) from{" "}
//           <strong>{categoryFilter}</strong>.
//         </p>

//         <div className="text-xs text-gray-700 mb-4 leading-relaxed bg-gray-50 border border-gray-200 rounded-xl p-3">
//           <div>
//             <strong>Date Range:</strong>{" "}
//             {tableStartDate
//               ? format(tableStartDate, "dd/MM/yyyy HH:mm")
//               : "N/A"}{" "}
//             →{" "}
//             {tableEndDate
//               ? format(tableEndDate, "dd/MM/yyyy HH:mm")
//               : "N/A"}
//           </div>
//           <div>
//             <strong>Node:</strong> {nodeNameFilter || "All"}
//           </div>
//         </div>

//         {/* ⚠️ Beyond current page warning */}
//         <div className="bg-yellow-50 border border-yellow-300 rounded-xl p-3 mb-4 text-sm text-yellow-800">
//           <strong>Note:</strong> This action will delete{" "}
//           <em>all matching alarms</em> within the selected filters, including
//           those <strong>not visible on the current page</strong>.
//         </div>

//         <label className="block text-sm font-medium text-gray-700 mb-2">
//           Your Password:
//         </label>
//         <input
//           type="password"
//           value={userPassword}
//           onChange={(e) => setUserPassword(e.target.value)}
//           onKeyDown={handlePasswordKeyDown}
//           className="w-full p-2 border border-gray-300 rounded-md mb-4 focus:outline-none focus:ring-2 focus:ring-red-600"
//           placeholder="Enter your password"
//           disabled={isDeleting}
//           ref={passwordInputRef}
//         />

//         <label className="flex items-center mb-5">
//           <input
//             type="checkbox"
//             checked={isConfirmed}
//             onChange={(e) => setIsConfirmed(e.target.checked)}
//             className="cursor-pointer mr-2 accent-red-600"
//             disabled={isDeleting}
//           />
//           <span className="text-sm text-gray-700">
//             I confirm the deletion of the above alarms.
//           </span>
//         </label>

//         <div className="flex justify-end space-x-2">
//           <button
//             onClick={() => {
//               setShowDeleteModal(false);
//               setUserPassword("");
//               setIsConfirmed(false);
//             }}
//             className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-all duration-200 cursor-pointer"
//             disabled={isDeleting}
//           >
//             Cancel
//           </button>
//           <button
//             onClick={handleDeleteAlarms}
//             className={`px-4 py-2 bg-red-700 text-white rounded-xl font-medium hover:bg-red-800 transition-all duration-200 flex items-center ${
//               isDeleting
//                 ? "opacity-50 cursor-not-allowed"
//                 : "cursor-pointer"
//             }`}
//             disabled={isDeleting}
//           >
//             {isDeleting ? "Deleting..." : "Delete"}
//           </button>
//         </div>
//       </div>
//     </div>
//   </Draggable>
// )}


//        {/* Export Limit Modal */}
// {showExportLimitModal && (
//   <Draggable>
//     <div
//       className="fixed inset-0 flex items-center justify-center z-50 cursor-move"
//       role="dialog"
//       aria-labelledby="export-limit-modal-title"
//       aria-modal="true"
//       onKeyDown={(e) => {
//         if (e.key === 'Escape') handleExportCancel();
//         e.stopPropagation();
//       }}
//       tabIndex={-1}
//     >
//       <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl border border-gray-200">
//         <h2
//           id="export-limit-modal-title"
//           className="text-lg font-semibold text-gray-900 mb-2 flex items-center"
//         >
//           ⚠️ Export Limit Reached
//         </h2>

//         <p className="text-gray-700 text-sm mb-4">
//           Found <span className="font-semibold text-red-600">{exportTotalCount.toLocaleString()}</span>{' '}
//           alarms — that’s over the <strong>10,000</strong> limit.
//         </p>

//         <div className="bg-gray-50 rounded-xl p-3 mb-4 text-sm text-gray-800 border border-gray-200">
//           <div><span className="font-medium">Date Range:</span>{' '}
//             {tableStartDate ? format(new Date(tableStartDate), 'dd/MM/yyyy HH:mm') : 'N/A'} →{' '}
//             {tableEndDate ? format(new Date(tableEndDate), 'dd/MM/yyyy HH:mm') : 'N/A'}
//           </div>
//           <div><span className="font-medium">Node:</span> {nodeNameFilter || 'All Nodes'}</div>
//           <div><span className="font-medium">Category:</span> {categoryFilter || 'All'}</div>
//         </div>

//         <p className="text-gray-600 text-sm mb-5 leading-relaxed">
//           You can only export up to <strong>10,000 alarms</strong> at a time.
//           Would you like to continue and export just the first 10,000 alarms?
//         </p>

//         <div className="flex justify-end space-x-2">
//           <button
//             onClick={handleExportCancel}
//             className="px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-all duration-200 cursor-pointer"
//             aria-label="Cancel export"
//           >
//             Cancel
//           </button>
//           <button
//             onClick={handleExportProceed}
//             className="px-4 py-2 text-sm bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-all duration-200 cursor-pointer"
//             aria-label="Proceed with exporting 10,000 alarms"
//           >
//             Export 10,000
//           </button>
//         </div>
//       </div>
//     </div>
//   </Draggable>
// )}
                
//         </div>
//       </div>
//     </div>
//   );
// };

// export default ArchiveAlarms;
