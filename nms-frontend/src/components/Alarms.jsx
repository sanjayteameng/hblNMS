import React, { useEffect, useState, useRef } from 'react';
import { saveAs } from 'file-saver';
import axios from 'axios';
import { API_BASE_URL } from '../config';
import {
  startOfDay,
  endOfDay,
  format,
  subDays,
  startOfMonth,
} from 'date-fns';
import { motion } from 'framer-motion';
import { toast } from 'react-toastify';
import {
  RefreshCw,
  ArrowDown,
  ArrowUp,
  Download,
  ChevronLeft,
  ChevronRight,
  Trash2,
} from 'react-feather';
import { AlertTriangle, CheckCircle } from 'lucide-react';
import Draggable from 'react-draggable';
import ExcelJS from "exceljs";
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import CompanyLogo from '../assets/logo1.png';

const Alarms = ({ userName, privilegeLevel }) => {
  const [alarms, setAlarms] = useState([]);
  const [sortConfig, setSortConfig] = useState({ key: 'timestamp', direction: 'desc' });
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [nodeNameFilter, setNodeNameFilter] = useState('');
  // const [categoryFilter, setCategoryFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState("");
  const [nodeNames, setNodeNames] = useState([]);
  const [isFilterApplied, setIsFilterApplied] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [userPassword, setUserPassword] = useState('');
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [tableStartDate, setTableStartDate] = useState(null);
  const [tableEndDate, setTableEndDate] = useState(null);
  const [totalAlarmsCount, setTotalAlarmsCount] = useState(0);

  // NEW – store full node objects
  const [nodes, setNodes] = useState([]);           // [{ name, device_model, device_type }, ...]
  // const [nodeNameFilter, setNodeNameFilter] = useState('');
  // const [categoryFilter, setCategoryFilter] = useState('');


  const [columnWidths, setColumnWidths] = useState({
    node_name: '12%',
    model: '10%',
    //nwring: '10%',
    //station_id: '5%',
    ip_address: '8%',
    category: '10%',
    alarm_id: '10%',
    status: '10%',
  //  location: '10%',
    timestamp: '15%',    
    //category: '10%',
  });
  const [isResizing, setIsResizing] = useState(null);
  const [appliedFilters, setAppliedFilters] = useState({
    nodeName: '',
    category: 'Optical',
    startDate: null,
    endDate: null,
  });
  const [presetFilter, setPresetFilter] = useState('');
  const resizeRef = useRef({ column: null, startX: 0, startWidth: 0 });
  const passwordInputRef = useRef(null);
  const itemsPerPage = 250;
  const [showExportLimitModal, setShowExportLimitModal] = useState(false); // New state for export limit modal
  const [exportTotalCount, setExportTotalCount] = useState(0); // Store total count when limit exceeded


  const categoryOptionsByModel = {
    "tansy lite": ["e1", "optical", "ethernet"],
    "5022": ["optical", "ethernet"],
    "5040": ["optical", "ethernet"],          // add if needed
    "5080": ["optical", "ethernet"],          // add if needed
    neon5600: ["io", "ethernet", "rasta", "quard"],
    // add more models here
  };

  useEffect(() => {
    fetchNodeNames();
  }, []);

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

  // const fetchNodeNames = async () => {
  //   try {
  //     const response = await axios.get(`${API_BASE_URL}/api/nodeNames`, {
  //       headers: { 'Content-Type': 'application/json' },
  //       withCredentials: true,
  //     });
  //     const uniqueNodeNames = [...new Set(response.data || [])].filter(
  //       (name) => name.toLowerCase() !== 'all nodes'
  //     );
  //     setNodeNames(uniqueNodeNames);
  //   } catch (error) {
  //     console.error('Failed to fetch node names:', error);
  //   }
  // };

  const fetchNodeNames = async () => {
  try {
    // Prefer an endpoint that returns full node info
    // Example response expected:
    // [{ name: "Node-A", device_model: "neon5600", device_type: "..." }, ...]
    const response = await axios.get(`${API_BASE_URL}/api/nodeNames`, {
      headers: { 'Content-Type': 'application/json' },
      withCredentials: true,
    });

    const data = response.data || [];

    // If your current API only returns string names, you need to change the backend
    // to also return device_model & device_type.
    // Temporary fallback if API still returns only names:
    const formatted = Array.isArray(data)
      ? data.map((item) =>
          typeof item === 'string'
            ? { name: item, device_model: '', device_type: '' }
            : {
                name: item.name || item.node_name,
                device_model: item.device_model || item.model || item.type || '',
                device_type: item.device_type || '',
              }
        )
      : [];

      

    // Remove "All Nodes" if present
    const unique = formatted.filter(
      (n) => n.name && n.name.toLowerCase() !== 'all nodes'
    );
 console.log("Formatted nodes with model:", unique);  // ← 2. Check this
    setNodes(unique);
  } catch (error) {
    console.error('Failed to fetch nodes:', error);
    toast.error('Failed to load node list');
  }
};

const getSelectedNodeModel = () => {
  if (!nodeNameFilter) return null;
  const node = nodes.find((n) => n.name === nodeNameFilter);
  return node?.device_model?.toLowerCase() || null;
};

  const formatDateForBackend = (date) => {
    if (!date) return null;
    return format(new Date(date), 'yyyy-MM-dd HH:mm:ss');
  };

  // const fetchAlarms = async (page = 1) => {
  //   const categoryMap = {
  //     Optical: 'optical',
  //     Rasta: 'rasta',
  //     IO: 'io',
  //     Slot: 'slotstatus',
  //     Health: 'health',
  //     ForcePickup: 'forcepickup', // NEW
  //     All: 'all',
  //   };
  //   const category = categoryMap[categoryFilter] || categoryFilter.toLowerCase();

  //   if (nodeNameFilter && !nodeNames.includes(nodeNameFilter)) {
  //     toast.warn('Selected node name is invalid.');
  //     return;
  //   }
  //   if (tableStartDate && tableEndDate && new Date(tableEndDate) < new Date(tableStartDate)) {
  //     toast.warn('To Date must be after From Date.');
  //     return;
  //   }

  //   try {
  //     const params = {
  //       page: parseInt(page, 10),
  //       pageSize: itemsPerPage,
  //     };
  //     if (nodeNameFilter) params.nodeName = nodeNameFilter;
  //     if (tableStartDate) params.fromDate = formatDateForBackend(tableStartDate);
  //     if (tableEndDate) params.toDate = formatDateForBackend(tableEndDate);

  //     setIsLoading(true);

  //     let allAlarms = [];
  //     let total = 0;
  //     let totalPagesResult = 1;

  //     if (category === 'all') {
  //       const categories = ['optical', 'rasta', 'io', 'slotstatus', 'health', 'forcepickup']; // NEW
  //       const categoryDisplayMap = {
  //         optical: 'Optical',
  //         rasta: 'Rasta',
  //         io: 'IO',
  //         slotstatus: 'Slot',
  //         health: 'Health',
  //         forcepickup: 'ForcePickup', // NEW
  //       };

  //       const responses = await Promise.all(
  //         categories.map((cat) =>
  //           axios.get(`${API_BASE_URL}/api/alarmspage/${cat}`, {
  //             params,
  //             headers: { 'Content-Type': 'application/json' },
  //             withCredentials: true,
  //           })
  //         )
  //       );

  //       responses.forEach((response, index) => {
  //         const cat = categories[index];
  //         const alarmsWithCategory = (response.data?.alarms || []).map((alarm) => ({
  //           ...alarm,
  //           category: categoryDisplayMap[cat],
  //         }));
  //         allAlarms = [...allAlarms, ...alarmsWithCategory];
  //         total += response.data.total || 0;
  //         totalPagesResult = Math.max(totalPagesResult, response.data.totalPages || 1);
  //       });

  //       allAlarms = allAlarms
  //         .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
  //         .slice(0, itemsPerPage);
  //     } else {
  //       const response = await axios.get(`${API_BASE_URL}/api/alarmspage/${category}`, {
  //         params,
  //         headers: { 'Content-Type': 'application/json' },
  //         withCredentials: true,
  //       });

  //       allAlarms = (response.data?.alarms || []).map((alarm) => ({
  //         ...alarm,
  //         category: categoryFilter,
  //       }));
  //       total = response.data.total || 0;
  //       totalPagesResult = response.data.totalPages || 1;
  //     }

  //     setAlarms(allAlarms);
  //     setTotalPages(totalPagesResult);
  //     setCurrentPage(parseInt(page, 10));
  //     setTotalAlarmsCount(total);
  //     setAppliedFilters({
  //       nodeName: nodeNameFilter || '',
  //       category: categoryFilter,
  //       startDate: tableStartDate ? formatDateForBackend(tableStartDate) : null,
  //       endDate: tableEndDate ? formatDateForBackend(tableEndDate) : null,
  //     });
  //     if (allAlarms.length === 0) {
  //       toast.info('No alarms found for the selected filters');
  //     }
  //   } catch (error) {
  //     setAlarms([]);
  //     setTotalAlarmsCount(0);
  //     toast.error(error.response?.data?.message || 'Failed to fetch alarms');
  //     console.error(`Failed to fetch alarms: ${error.message}`);
  //   } finally {
  //     setIsLoading(false);
  //   }
  // };


  const fetchAlarms = async (page = 1) => {
    // 1. Basic validation for dates
    if (tableStartDate && tableEndDate && new Date(tableEndDate) < new Date(tableStartDate)) {
        toast.warn('To Date must be after From Date.');
        return;
    }

    try {
        // 2. Prepare query parameters
        // const params = {
        //     page: parseInt(page, 10),
        //     pageSize: itemsPerPage,           // usually 100–250
        // };

        // // Node filter - only send if specific node is selected
        // if (nodeNameFilter && nodeNameFilter !== 'All Nodes') {
        //     params.nodeName = nodeNameFilter;
        // }

        // // Date filters - only send if both dates are selected
        // if (tableStartDate) {
        //     params.fromDate = formatDateForBackend(tableStartDate);
        // }
        // if (tableEndDate) {
        //     params.toDate = formatDateForBackend(tableEndDate);
        // }

      const params = {
      page: parseInt(page, 10),
      pageSize: itemsPerPage,
    };

    if (nodeNameFilter && nodeNameFilter !== 'All Nodes') {
      params.nodeName = nodeNameFilter;

      // Also send the model of the selected node
      const model = getSelectedNodeModel();
      if (model) {
        params.device_model = model;
      }
    }

    if (categoryFilter) {
      params.category = categoryFilter;          // e.g. "optical", "ethernet", ...
    }

    if (tableStartDate) {
      params.fromDate = formatDateForBackend(tableStartDate);
    }
    if (tableEndDate) {
      params.toDate = formatDateForBackend(tableEndDate);
    }

        setIsLoading(true);

        // 3. Single endpoint - everything comes from one table
        const response = await axios.get(
            `${API_BASE_URL}/api/alarmspage`,    // ← recommended clean endpoint name
            // or keep: `${API_BASE_URL}/api/alarmspage`
            {
                params,
                headers: { 'Content-Type': 'application/json' },
                withCredentials: true,
            }
        );

        // 4. Prepare data for display
        const alarms = response.data?.alarms || [];
     
        // Optional: Format timestamp nicely if backend doesn't do it
        // You can also do this in the table render if preferred
        const formattedAlarms = alarms.map(alarm => ({
            ...alarm,
            timestamp: alarm.timestamp 
                ? format(new Date(alarm.timestamp), 'yyyy-MM-dd HH:mm:ss')
                : 'N/A'
        }));

        // 5. Update states
        setAlarms(formattedAlarms);
        setTotalPages(response.data.totalPages || 1);
        setCurrentPage(parseInt(page, 10));
        setTotalAlarmsCount(response.data.total || 0);

        setAppliedFilters({
            nodeName: nodeNameFilter || 'All Nodes',
            startDate: tableStartDate ? formatDateForBackend(tableStartDate) : null,
            endDate: tableEndDate ? formatDateForBackend(tableEndDate) : null,
        });

        // Feedback
        if (formattedAlarms.length === 0) {
            toast.info('No alarms found for the selected filters');
        }

    } catch (error) {
        console.error('Failed to fetch alarms:', error);
        toast.error(error.response?.data?.message || 'Failed to load alarms');
        
        setAlarms([]);
        setTotalAlarmsCount(0);
        setTotalPages(1);
    } finally {
        setIsLoading(false);
    }
};



  // const handleDeleteAlarms = async () => {
  //   if (!userPassword) {
  //     toast.warn('Please enter your password to proceed.');
  //     return;
  //   }
  //   if (!isConfirmed) {
  //     toast.warn('Please confirm the deletion by checking the box.');
  //     return;
  //   }

  //   setIsDeleting(true);
  //   try {
  //     const categoryMap = {
  //       Optical: 'optical',
  //       Rasta: 'rasta',
  //       IO: 'io',
  //       Slot: 'slotstatus',
  //       Health: 'health',
  //       ForcePickup: 'forcepickup', // NEW
  //       All: 'all',
  //     };
  //     //const category = categoryMap[categoryFilter] || categoryFilter.toLowerCase();
  //     const category = "alarm_tb";
  //     const response = await fetch(`${API_BASE_URL}/api/alarms/${category}`, {
  //       method: 'DELETE',
  //       headers: { 'Content-Type': 'application/json' },
  //       body: JSON.stringify({
  //         nodeName: nodeNameFilter || undefined,
  //         fromDate: tableStartDate ? formatDateForBackend(tableStartDate) : null,
  //         toDate: tableEndDate ? formatDateForBackend(tableEndDate) : null,
  //         userId: userName,
  //         password: userPassword,
  //       }),
  //       credentials: 'include',
  //     });

  //     const data = await response.json();

  //     if (response.ok) {
  //       toast.success(`${data.deletedCount || 0} alarms archived and deleted successfully`);
  //       setAlarms([]);
  //       setTotalAlarmsCount(0);
  //       setIsFilterApplied(false);
  //       setShowDeleteModal(false);
  //       setUserPassword('');
  //       setIsConfirmed(false);
  //       setAppliedFilters({
  //         nodeName: '',
  //         category: categoryFilter,
  //         startDate: null,
  //         endDate: null,
  //       });
  //     } else {
  //       if (response.status === 401) {
  //         toast.error(data.message || 'Invalid password.');
  //         setUserPassword('');
  //         passwordInputRef.current?.focus();
  //       } else if (response.status === 400) {
  //         toast.warn(data.message || 'Invalid request parameters.');
  //       } else {
  //         toast.error(data.message || 'Failed to archive/delete alarms');
  //       }
  //     }
  //   } catch (error) {
  //     toast.error('Failed to archive/delete alarms');
  //     console.error('Failed to archive/delete alarms:', error);
  //   } finally {
  //     setIsDeleting(false);
  //   }
  // };

/************* */

  // const handleDeleteAlarms = async () => {

   
  // if (!userPassword) {
  //   toast.warn('Please enter your password to proceed.');
  //   return;
  // }
  // if (!isConfirmed) {
  //   toast.warn('Please confirm the deletion by checking the box.');
  //   return;
  // }

  // setIsDeleting(true);

  // try {
  //   // No more categoryMap or category-specific URL
  //   // We always hit the same endpoint: /api/alarms
  //   const response = await fetch(`${API_BASE_URL}/api/alarms`, {
  //     method: 'DELETE',
  //     headers: { 'Content-Type': 'application/json' },
  //     body: JSON.stringify({
  //       nodeName: nodeNameFilter || undefined,
  //       fromDate: tableStartDate ? formatDateForBackend(tableStartDate) : null,
  //       toDate: tableEndDate ? formatDateForBackend(tableEndDate) : null,
  //       userId: userName,
  //       password: userPassword,
  //       // Optional: you can still send categoryFilter if backend needs it for filtering
  //     //  category: categoryFilter !== 'All' ? categoryFilter : undefined,
  //     }),
  //     credentials: 'include',
  //   });

  //   const data = await response.json();

  //   if (response.ok) {
  //     toast.success(`${data.deletedCount || 0} alarms archived and deleted successfully`);
  //     setAlarms([]);
  //     setTotalAlarmsCount(0);
  //     setIsFilterApplied(false);
  //     setShowDeleteModal(false);
  //     setUserPassword('');
  //     setIsConfirmed(false);
  //     setAppliedFilters({
  //       nodeName: '',
  //       category: categoryFilter,
  //       startDate: null,
  //       endDate: null,
  //     });
  //   } else {
  //     if (response.status === 401) {
  //       toast.error(data.message || 'Invalid password.');
  //       setUserPassword('');
  //       passwordInputRef.current?.focus();
  //     } else if (response.status === 400) {
  //       toast.warn(data.message || 'Invalid request parameters.');
  //     } else {
  //       toast.error(data.message || 'Failed to archive/delete alarms');
  //     }
  //   }
  // } catch (error) {
  //   toast.error('Failed to archive/delete alarms');
  //   console.error('Failed to archive/delete alarms:', error);
  // } finally {
  //   setIsDeleting(false);
  // }
  // };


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
    const response = await fetch(`${API_BASE_URL}/api/alarms`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nodeName: nodeNameFilter || undefined,
        category: categoryFilter || undefined,           // ← new
        device_model: getSelectedNodeModel() || undefined, // ← optional
        fromDate: tableStartDate ? formatDateForBackend(tableStartDate) : null,
        toDate: tableEndDate ? formatDateForBackend(tableEndDate) : null,
        userId: userName,
        password: userPassword,
      }),
      credentials: 'include',
    });

    const data = await response.json();

    if (response.ok) {
      toast.success(`${data.deletedCount || 0} alarms archived and deleted successfully`);
      setAlarms([]);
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
      } else if (response.status === 400) {
        toast.warn(data.message || 'Invalid request parameters.');
      } else {
        toast.error(data.message || 'Failed to archive/delete alarms');
      }
    }
  } catch (error) {
    toast.error('Failed to archive/delete alarms');
    console.error('Failed to archive/delete alarms:', error);
  } finally {
    setIsDeleting(false);
  }
};


  const deleteAlarmsByFilter = () => {
    if (privilegeLevel === 'LP') {
      toast.warn('Requires High privileges to perform this action. Contact Admin.');
      return;
    }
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
    const toastId = toast.loading('Exporting alarms to Excel...');

    try {
      // ===== 1. Prepare parameters =====
      const params = {
        proceed: proceed ? 'true' : 'false',
      };

      if (nodeNameFilter) params.nodeName = nodeNameFilter;
      if (categoryFilter) params.category = categoryFilter;
      if (tableStartDate) params.fromDate = formatDateForBackend(tableStartDate);
      if (tableEndDate) params.toDate = formatDateForBackend(tableEndDate);

      // ===== 2. Call the new single export endpoint =====
      const response = await axios.get(`${API_BASE_URL}/api/alarms/export`, {
        params,
        headers: { 'Content-Type': 'application/json' },
        withCredentials: true,
      });

      // ===== 3. Handle limit exceeded =====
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

      let dataToExport = response.data.alarms || [];

      if (dataToExport.length === 0) {
        toast.update(toastId, {
          render: 'No alarms to export',
          type: 'info',
          isLoading: false,
          autoClose: 3000,
        });
        return;
      }

      // ===== 4. Create Excel Workbook =====
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Alarms');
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
      const titleRow = worksheet.addRow(['Team NMS Alarm Report']);
      titleRow.getCell(1).font = { bold: true, size: 14 };
      worksheet.mergeCells(`A${currentRow}:D${currentRow}`);
      currentRow++;
      worksheet.addRow([]);
      currentRow++;

      // Report Details
      const reportDetails = [
        { key: 'Company Name', value: 'Team Engineers Advanced Technologies India Pvt Ltd' },
        { key: 'Product', value: 'Team NMS' },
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
          status: 'Down / Off / Fail / Unreachable',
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
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E0E0' } };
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

      // ===== 5. Table Headers (matching new fields) =====
      worksheet.columns = [
        { key: 'node_name', width: 22 },
        { key: 'model', width: 18 },
        { key: 'ip_address', width: 16 },
        { key: 'category', width: 14 },
        { key: 'alarm_id', width: 14 },
        { key: 'status', width: 12 },
        { key: 'timestamp', width: 22 },
      ];

      const headerRow = worksheet.addRow([
        'Name',
        'Model',
        'IP Address',
        'Category',
        'Port#',
        'Status',
        'Timestamp',
      ]);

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
        to: { row: headerRow.number, column: 7 },
      };
      currentRow++;

      // ===== 6. Add Data Rows =====
      dataToExport.forEach((row) => {
        const newRow = worksheet.addRow({
          node_name: row.node_name || 'Unknown',
          model: row.model || row.device_type || 'Unknown',
          ip_address: row.ip_address || 'N/A',
          category: row.category || 'N/A',
          alarm_id: row.alarm_id || 'N/A',
          status: row.status || 'N/A',
          timestamp: row.timestamp
            ? format(new Date(row.timestamp), 'yyyy-MM-dd HH:mm:ss')
            : 'N/A',
        });

        // Status color
        const normalizedStatus = (row.status || '').trim().toLowerCase();
        if (['down', 'off', 'fail', 'unreachable', 'invalid ip'].includes(normalizedStatus)) {
          newRow.getCell('status').fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFEF5350' },
          };
        } else if (['up', 'on', 'alive'].includes(normalizedStatus)) {
          newRow.getCell('status').fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF66BB6A' },
          };
        }
      });

      // ===== 7. Download =====
      const buffer = await workbook.xlsx.writeBuffer();
      const fileName = `alarms_${categoryFilter || 'all'}_${format(new Date(), 'yyyy-MM-dd')}.xlsx`;
      saveAs(new Blob([buffer]), fileName);

      toast.update(toastId, {
        render: 'Alarms exported successfully',
        type: 'success',
        isLoading: false,
        autoClose: 3000,
      });
    } catch (error) {
      console.error('Export Error:', error);

      let errorMessage = 'Failed to export alarms';
      if (error.response) {
        if (error.response.status === 400 && error.response.data.limitExceeded) {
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
        errorMessage = error.response.data.message || errorMessage;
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
  //   const categoryMap = {
  //     Optical: 'optical',
  //     Rasta: 'rasta',
  //     IO: 'io',
  //     Slot: 'slotstatus',
  //     Health: 'health',
  //     All: 'all',
  //   };
  //   const category = categoryMap[categoryFilter] || categoryFilter?.toLowerCase() || 'All';

  //   const toastId = toast.loading('Exporting alarms to Excel...');
  //   try {
  //     const params = { status: 'all', proceed: proceed ? 'true' : 'false' };
  //     if (nodeNameFilter) params.nodeName = nodeNameFilter;
  //     if (tableStartDate) params.fromDate = formatDateForBackend(tableStartDate);
  //     if (tableEndDate) params.toDate = formatDateForBackend(tableEndDate);

  //     // console.log('Export API Call:', {
  //     //   url: `${API_BASE_URL}/api/alarms/${category}/export`,
  //     //   params,
  //     // });

  //     const response = await axios.get(`${API_BASE_URL}/api/alarms/${category}/export`, {
  //       params,
  //       headers: { 'Content-Type': 'application/json' },
  //       withCredentials: true,
  //     });

  //     // console.log('Export API Response:', response.data);

  //     if (response.data.limitExceeded) {
  //       // console.log('Limit Exceeded Detected:', {
  //       //   totalCount: response.data.totalCount,
  //       //   limitExceeded: response.data.limitExceeded,
  //       // });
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

  //     let dataToExport = (response.data.alarms || []).map((alarm) => ({
  //       ...alarm,
  //       category: category === 'all' ? alarm.category : categoryFilter || 'All',
  //     }));

  //     // console.log('Data to Export:', dataToExport.length);

  //     if (dataToExport.length === 0) {
  //       toast.update(toastId, {
  //         render: 'No alarms to export',
  //         type: 'info',
  //         isLoading: false,
  //         autoClose: 3000,
  //       });
  //       return;
  //     }

  //     // Rest of the Excel export logic (unchanged)
  //     const workbook = new ExcelJS.Workbook();
  //     const worksheet = workbook.addWorksheet('Alarms');
  //     let currentRow = 1;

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

  //     const titleRow = worksheet.addRow(['FnMUX NMS Alarm Report']);
  //     titleRow.getCell(1).font = { bold: true, size: 14 };
  //     worksheet.mergeCells(`A${currentRow}:D${currentRow}`);
  //     currentRow++;
  //     worksheet.addRow([]);
  //     currentRow++;

  //     const reportDetails = [
  //       { key: 'Company Name', value: 'Team Engineers Advanced Technologies India Pvt Ltd' },
  //       { key: 'Product', value: 'FnMUX NMS' },
  //       { key: 'Excel Generated Time', value: format(new Date(), 'yyyy-MM-dd HH:mm:ss') },
  //       { key: 'Exported By', value: userName || 'Unknown' },
  //       { key: 'Export Date', value: format(new Date(), 'yyyy-MM-dd HH:mm:ss') },
  //       { key: 'Category', value: categoryFilter || 'All' },
  //       {
  //         key: 'Date Range',
  //         value: tableStartDate && tableEndDate
  //           ? `${format(new Date(tableStartDate), 'yyyy-MM-dd HH:mm:ss')} to ${format(new Date(tableEndDate), 'yyyy-MM-dd HH:mm:ss')}`
  //           : 'N/A',
  //       },
  //       { key: 'Node Name', value: nodeNameFilter || 'All Nodes' },
  //     ];

  //     const categoryColors = {
  //       Optical: 'FFFFF59D',
  //       Rasta: 'FF90CAF9',
  //       IO: 'FFE1BEE7',
  //       Slot: 'FFA5D6A7',
  //       Health: 'FF80DEEA',
  //     };

  //     reportDetails.forEach((item) => {
  //       const row = worksheet.addRow([item.key, item.value]);
  //       row.getCell(1).font = { bold: true };
  //       row.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E0E0' } };
  //       row.getCell(2).font = { bold: true };
  //       if (item.key === 'Category' && categoryColors[item.value]) {
  //         row.getCell(2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: categoryColors[item.value] } };
  //       }
  //       currentRow++;
  //     });

  //     worksheet.addRow([]);
  //     currentRow++;

  //     const statusColors = [
  //       { status: 'Down/Off/Fail/Unreachable/Invalid IP', color: 'FFEF5350', description: 'Red - Indicates critical status' },
  //       { status: 'Up/On/Alive', color: 'FF66BB6A', description: 'Green - Indicates normal status' },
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
  //       row.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: item.color } };
  //       currentRow++;
  //     });

  //     worksheet.addRow([]);
  //     currentRow++;

  //     const categoryLegend = [
  //       { category: 'Optical', color: 'FFFFF59D', description: 'Yellow' },
  //       { category: 'Rasta', color: 'FF90CAF9', description: 'Blue' },
  //       { category: 'IO', color: 'FFE1BEE7', description: 'Purple' },
  //       { category: 'Slot', color: 'FFA5D6A7', description: 'Green' },
  //       { category: 'Health', color: 'FF80DEEA', description: 'Cyan' },
  //     ];

  //     const categoryLegendHeader = worksheet.addRow(['Category Color Legend', '']);
  //     categoryLegendHeader.eachCell((cell) => {
  //       cell.font = { bold: true };
  //       cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E0E0' } };
  //     });
  //     worksheet.mergeCells(`A${currentRow}:B${currentRow}`);
  //     currentRow++;

  //     categoryLegend.forEach((item) => {
  //       const row = worksheet.addRow([item.category, item.description]);
  //       row.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: item.color } };
  //       currentRow++;
  //     });

  //     worksheet.addRow([]);
  //     currentRow++;

  //     worksheet.columns = [
  //       { key: 'node_name', width: 25 },
  //       { key: 'type', width: 20 },
  //       { key: 'station_id', width: 12 },
  //       { key: 'ip_address', width: 15 },
  //       { key: 'category', width: 15 },
  //       { key: 'alarm_id', width: 20 },
  //       { key: 'status', width: 15 },
  //       { key: 'timestamp', width: 25 },
  //     ];

  //     const headerRow = worksheet.addRow([
  //       'Name',
  //       'Type',
  //       'StationId',
  //       'IP',
  //       'Category',
  //       'AlarmId',
  //       'Status',
  //       'Timestamp',
  //     ]);
  //     headerRow.eachCell((cell) => {
  //       cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  //       cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF000000' } };
  //     });

  //     worksheet.autoFilter = {
  //       from: { row: headerRow.number, column: 1 },
  //       to: { row: headerRow.number, column: 8 },
  //     };
  //     currentRow++;

  //     dataToExport.forEach((row) => {
  //       const newRow = worksheet.addRow({
  //         node_name: row.node_name || 'Unknown',
  //         type: row.type || 'Unknown',
  //         station_id: row.station_id || 'N/A',
  //         ip_address: row.ip_address || 'N/A',
  //         category: row.category || 'N/A',
  //         alarm_id: row.alarm_id || 'N/A',
  //         status: row.status || 'N/A',
  //         timestamp: row.timestamp
  //           ? format(new Date(row.timestamp), 'yyyy-MM-dd HH:mm:ss')
  //           : 'N/A',
  //       });

  //       const normalizedStatus = row.status?.trim().toLowerCase();
  //       if (['down', 'off', 'fail', 'unreachable', 'invalid ip'].includes(normalizedStatus)) {
  //         newRow.getCell('status').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEF5350' } };
  //       } else if (['up', 'on', 'alive'].includes(normalizedStatus)) {
  //         newRow.getCell('status').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF66BB6A' } };
  //       }

  //       if (categoryColors[row.category]) {
  //         newRow.getCell('category').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: categoryColors[row.category] } };
  //       }
  //       currentRow++;
  //     });

  //     const buffer = await workbook.xlsx.writeBuffer();
  //     saveAs(new Blob([buffer]), `${category}_alarms_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
  //     toast.update(toastId, {
  //       render: 'Alarms exported successfully',
  //       type: 'success',
  //       isLoading: false,
  //       autoClose: 3000,
  //     });
  //   } catch (error) {
  //     console.error('Export Error:', {
  //       message: error.message,
  //       response: error.response?.data,
  //       status: error.response?.status,
  //     });
  //     let errorMessage = 'Failed to export alarms';
  //     if (error.response) {
  //       if (error.response.status === 400 && error.response.data.limitExceeded) {
  //         // console.log('Limit Exceeded in Error Response:', {
  //         //   totalCount: error.response.data.totalCount,
  //         //   limitExceeded: error.response.data.limitExceeded,
  //         // });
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
  //       errorMessage = error.response.data.message || `Failed to export alarms: Server responded with ${error.response.status}`;
  //     } else if (error.request) {
  //       errorMessage = 'Failed to export alarms: No response from server';
  //     } else {
  //       errorMessage = `Failed to export alarms: ${error.message}`;
  //     }
  //     toast.update(toastId, {
  //       render: errorMessage,
  //       type: 'error',
  //       isLoading: false,
  //       autoClose: 5000,
  //     });
  //   }
  // };

  const handleExportProceed = () => {
    setShowExportLimitModal(false);
    exportToExcel(true); // Call export with proceed=true
  };

  const handleExportCancel = () => {
    setShowExportLimitModal(false);
    setExportTotalCount(0);
  };
  const handleApplyFilter = () => {
    if (!tableStartDate || !tableEndDate) {
      toast.warn('Please select both From and To dates.');
      return;
    }
    setIsFilterApplied(true);
    setCurrentPage(1);
    setAlarms([]);
    fetchAlarms(1);
  };

  const handleResetAll = () => {
    setTableStartDate(null);
    setTableEndDate(null);
    setNodeNameFilter('');
    setCategoryFilter('');
    setPresetFilter('');
    setIsFilterApplied(false);
    setAlarms([]);
    setCurrentPage(1);
    setTotalPages(1);
    setTotalAlarmsCount(0);
    setAppliedFilters({ nodeName: '', category: 'Optical', startDate: null, endDate: null });
  };

  // const handleCategoryChange = (e) => {
  //   setCategoryFilter(e.target.value);
  //   setAlarms([]);
  //   setIsFilterApplied(false);
  // };

  const handleCategoryChange = (e) => {
  setCategoryFilter(e.target.value);
};

  // const handleNodeNameChange = (e) => {
  //   setNodeNameFilter(e.target.value);
  //   setAlarms([]);
  //   setIsFilterApplied(false);
  // };
  const handleNodeNameChange = (e) => {
  const newNode = e.target.value;
  setNodeNameFilter(newNode);
  setCategoryFilter('');               // reset category when node changes
};

  const handlePresetChange = (e) => {
    const value = e.target.value;
    setPresetFilter(value);
    const today = new Date();
    today.setHours(23, 59, 59, 999);

    if (value === 'today') {
      setTableStartDate(startOfDay(today));
      setTableEndDate(today);
    } else if (value === 'last7') {
      setTableStartDate(startOfDay(subDays(today, 6)));
      setTableEndDate(today);
    } else if (value === 'month') {
      setTableStartDate(startOfDay(startOfMonth(today)));
      setTableEndDate(today);
    } else {
      setTableStartDate(null);
      setTableEndDate(null);
    }
    setAlarms([]);
    setIsFilterApplied(false);
  };

  const handleStartDateChange = (e) => {
    setTableStartDate(e.target.value ? new Date(e.target.value) : null);
    setPresetFilter('');
    setAlarms([]);
    setIsFilterApplied(false);
  };

  const handleEndDateChange = (e) => {
    setTableEndDate(e.target.value ? new Date(e.target.value) : null);
    setPresetFilter('');
    setAlarms([]);
    setIsFilterApplied(false);
  };

  const sortData = (key) => {
    let direction = sortConfig.key === key && sortConfig.direction === 'asc' ? 'desc' : 'asc';
    if (key === 'timestamp' && sortConfig.key !== key) direction = 'desc';
    setSortConfig({ key, direction });
    setAlarms([...alarms].sort((a, b) => {
      if (key === 'timestamp') {
        const dateA = a.timestamp ? new Date(a.timestamp) : new Date(0);
        const dateB = b.timestamp ? new Date(b.timestamp) : new Date(0);
        return direction === 'asc' ? dateA - dateB : dateB - dateA;
      }
      return direction === 'asc'
        ? String(a[key] || '').localeCompare(String(b[key] || ''))
        : String(b[key] || '').localeCompare(String(a[key] || ''));
    }));
  };

  const startResizing = (e, columnKey) => {
    e.preventDefault();
    const columnElement = e.target.parentElement;
    const startWidth = columnElement.offsetWidth;
    setIsResizing(columnKey);
    resizeRef.current = { column: columnElement, startX: e.clientX, startWidth };
  };

  const getStatusIcon = (status) => {
    const normalizedStatus = status && typeof status === 'string' ? status.trim().toLowerCase() : '';
    switch (normalizedStatus) {
      case 'down':
      case 'off':
      case 'fail':
      case 'unreachable':
      case 'invalid ip':
        return <AlertTriangle size={16} className="text-red-600" />;
      case 'up':
      case 'on':
      case 'alive':
        return <CheckCircle size={16} className="text-green-600" />;
      default:
        return null;
    }
  };

  return (
    <div className="h-screen flex flex-col from-cyan-50 via-cyan-50 to-cyan-50 text-black">
      <div className="flex-grow p-4 sm:p-6">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="flex justify-between items-center mb-6"
        >
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="bg-white rounded-xl shadow-lg p-4 sm:p-6"
        >
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-800">Alarms</h2>
            <div className="flex items-center space-x-4">
            <button
              onClick={() => exportToExcel(false)}
              className={`bg-blue-600 text-white px-4 py-2 rounded-lg transition duration-200 flex items-center text-sm sm:text-base ${
                !isFilterApplied || !tableStartDate || !tableEndDate
                  ? 'opacity-50 cursor-not-allowed'
                  : 'hover:bg-blue-700 cursor-pointer'
              }`}
              disabled={!isFilterApplied || !tableStartDate || !tableEndDate}
              aria-label="Export archived alarms to Excel"
            >
              <Download size={18} className="mr-2" />
              Export Excel
            </button>
            </div>
          </div>

          <div className="border border-gray-200 rounded-lg p-4 bg-gray-50 mb-4">
            <div className="flex flex-wrap gap-4 items-center">
              {/* <select
                className="px-4 py-2 border border-gray-300 rounded-lg bg-white text-sm text-gray-700 w-full sm:w-40"
                value={categoryFilter}
                onChange={handleCategoryChange}
              >
                <option value="All">All</option>
                <option value="Optical">Optical</option>
                <option value="Rasta">Rasta</option>
                <option value="IO">I/O</option>
                <option value="Slot">Slot</option>
                <option value="Health">Health</option>
                <option value="ForcePickup">ForcePickup</option>
              </select> */}

              {/* <select
                className="px-4 py-2 border border-gray-300 rounded-lg bg-white text-sm text-gray-700 w-full sm:w-40"
                value={nodeNameFilter}
                onChange={handleNodeNameChange}
              >
                <option value="">All Nodes</option>
                {nodeNames.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select> */}

              {/* Category Filter - depends on selected node */}
              {/* <select
                className="px-4 py-2 border border-gray-300 rounded-lg bg-white text-sm text-gray-700 w-full sm:w-40"
                value={categoryFilter}
                onChange={handleCategoryChange}
                disabled={!nodeNameFilter}          // optional: disable until a node is selected
              >
                <option value="">All Categories</option>
                {(categoryOptionsByModel[nodeNameFilter] || []).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select> */}

              {/* Node Name Filter */}


            <select
              className="px-4 py-2 border border-gray-300 rounded-lg bg-white text-sm text-gray-700 w-full sm:w-48"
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

            {/* Category Filter – depends on selected node’s model */}
            <select
              className="px-4 py-2 border border-gray-300 rounded-lg bg-white text-sm text-gray-700 w-full sm:w-40"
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
            </select>


              
              <select
                className="px-4 py-2 border border-gray-300 rounded-lg bg-white text-sm text-gray-700 w-full sm:w-40"
                value={presetFilter}
                onChange={handlePresetChange}
              >
                <option value="">Custom Range</option>
                <option value="today">Today</option>
                <option value="last7">Last 7 Days</option>
                <option value="month">This Month</option>
              </select>
              <input
                type="datetime-local"
                value={tableStartDate ? format(tableStartDate, "yyyy-MM-dd'T'HH:mm") : ''}
                onChange={handleStartDateChange}
                className="px-4 py-2 border border-gray-300 rounded-lg bg-white text-sm text-gray-700 w-full sm:w-48"
              />
              <span className="text-gray-500">-</span>
              <input
                type="datetime-local"
                value={tableEndDate ? format(tableEndDate, "yyyy-MM-dd'T'HH:mm") : ''}
                onChange={handleEndDateChange}
                className="px-4 py-2 border border-gray-300 rounded-lg bg-white text-sm text-gray-700 w-full sm:w-48"
              />
              <button
                onClick={handleApplyFilter}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 transition duration-200 w-full sm:w-auto cursor-pointer"
              >
                Apply
              </button>
              <button
                onClick={deleteAlarmsByFilter}
                className={`px-4 py-2 bg-red-600 text-white rounded-lg text-sm transition duration-200 flex items-center w-full sm:w-auto ${
                  !isFilterApplied || !tableStartDate || !tableEndDate
                    ? 'opacity-50 cursor-not-allowed'
                    : 'hover:bg-red-700 cursor-pointer'
                }`}
                disabled={!isFilterApplied || !tableStartDate || !tableEndDate}
              >
                <Trash2 size={16} className="mr-2" />
                Delete
              </button>
              <button
                onClick={handleResetAll}
                className="px-4 py-2 bg-gray-500 cursor-pointer text-white rounded-lg text-sm hover:bg-gray-600 transition duration-200 w-full sm:w-auto"
              >
                Clear Filters
              </button>
            </div>
          </div>

          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
            <p className="text-sm text-gray-600 font-bold">
              {isFilterApplied && alarms.length > 0 ? (
                <>
                  <span>
                    Showing {(currentPage - 1) * itemsPerPage + 1}
                    {' - '}
                    {Math.min(currentPage * itemsPerPage, totalAlarmsCount)}
                    {' of '}
                    {totalAlarmsCount} ({appliedFilters.category})
                  </span>
                  {appliedFilters.startDate && appliedFilters.endDate ? (
                    <span>
                      {' '}
                      from {format(new Date(appliedFilters.startDate), 'dd/MM/yyyy HH:mm')} to{' '}
                      {format(new Date(appliedFilters.endDate), 'dd/MM/yyyy HH:mm')}
                    </span>
                  ) : (
                    ' for all dates'
                  )}
                  {appliedFilters.nodeName && `, Node: ${appliedFilters.nodeName}`}
                </>
              ) : (
                'Please click Apply to view the current applied filter data'
              )}
            </p>
          </div>

          <div className="overflow-hidden rounded-lg shadow-lg bg-white">
            <div className="overflow-auto" style={{ maxHeight: '60vh' }}>
              <div className="sticky top-0 z-10 bg-gray-100 border-b border-gray-200">
                <div className="flex" style={{ width: '100%' }}>
                  {[
                    { key: 'node_name', label: 'Name', width: columnWidths.node_name },
                    { key: 'model', label: 'Model', width: columnWidths.model, mobileHidden: true },
                   // { key: 'NWRing', label: 'NWRing', width: columnWidths.nwring, mobileHidden: true },
                   // { key: 'station_id', label: 'StationId', width: columnWidths.station_id, mobileHidden: true },
                    { key: 'ip_address', label: 'IP', width: columnWidths.ip_address, mobileHidden: true },
                    { key: 'category', label: 'category', width: columnWidths.category, mobileHidden: true },
                    //{ key: 'location', label: 'location', width: columnWidths.location },
                  //  { key: 'category', label: 'Category', width: columnWidths.category },
                    { key: 'alarm_id', label: 'Port#', width: columnWidths.alarm_id, mobileHidden: true },
                    { key: 'AlarmName', label: 'Status', width: columnWidths.status, mobileHidden: true },
                    { key: 'timestamp', label: 'Timestamp', width: columnWidths.timestamp, mobileHidden: true },
                  ].map(({ key, label, width, mobileHidden }) => (
                    <div
                      key={key}
                      className={`border-r border-gray-200 px-2 sm:px-4 py-1 sm:py-2 font-semibold text-left cursor-pointer text-gray-700 hover:bg-gray-200 flex items-center relative ${mobileHidden ? 'hidden sm:flex' : 'flex'}`}
                      style={{ width }}
                      onClick={() => sortData(key)}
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
              ) : alarms.length > 0 ? (
                <div>
                  {alarms.map((row) => (
                    <div
                      key={row.id}
                      className="flex border-b border-gray-200 hover:bg-gray-100"
                      title={row.status}
                    >
                      <div className="px-4 py-1 truncate border-r border-gray-200 text-sm text-gray-700" style={{ width: columnWidths.node_name }}>
                        {row.node_name || 'Unknown'}
                      </div>
                      <div className="px-4 py-1 truncate border-r border-gray-200 text-sm text-gray-700 hidden sm:flex" style={{ width: columnWidths.model }}>
                        {row.model || 'Unknown'}
                      </div>
                      {/* <div className="px-4 py-1 truncate border-r border-gray-200 text-sm text-gray-700 hidden sm:flex" style={{ width: columnWidths.station_id }}>
                        {row.station_id || 'N/A'}
                      </div> */}
                      <div className="px-4 py-1 truncate border-r border-gray-200 text-sm text-gray-700 hidden sm:flex" style={{ width: columnWidths.ip_address }}>
                        {row.ip_address || 'N/A'}
                      </div>
                       <div className="px-4 py-1 truncate border-r border-gray-200 text-sm text-gray-700 hidden sm:flex" style={{ width: columnWidths.category }}>
                        {row.category || 'Unknown'}
                      </div>
                      {/* <div
                        className={`px-4 py-1 truncate border-r border-gray-200 text-sm text-center ${
                          row.category === 'Rasta' ? 'bg-blue-100' :
                          row.category === 'IO' ? 'bg-purple-100' :
                          row.category === 'Optical' ? 'bg-yellow-100' :
                          row.category === 'Slot' ? 'bg-green-100' :
                          row.category === 'Health' ? 'bg-cyan-100' :
                          row.category === 'ForcePickup' ? 'bg-orange-100' :
                          'bg-gray-100 text-gray-700'
                        }`}
                        style={{ width: columnWidths.category }}
                      >
                        {row.category || 'N/A'}
                      </div> */}
                      <div className="px-4 py-1 truncate border-r border-gray-200 text-sm text-gray-700" style={{ width: columnWidths.alarm_id }}>
                        {row.alarm_id || 'N/A'}
                      </div>
                      <div className="px-4 py-1 truncate border-r border-gray-200 text-sm flex items-center space-x-2" style={{ width: columnWidths.status }}>
                        <span
                          className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                            row.status && ['down', 'off', 'fail', 'unreachable', 'invalid ip'].includes(row.status.trim().toLowerCase())
                              ? 'bg-red-100 text-red-600'
                              : row.status && ['up', 'on', 'alive'].includes(row.status.trim().toLowerCase())
                              ? 'bg-green-100 text-green-600'
                              : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {getStatusIcon(row.status)}
                          <span className="ml-1">{row.status || 'N/A'}</span>
                        </span>
                      </div>
                      <div className="px-4 py-1 truncate border-r border-gray-200 text-sm text-gray-700" style={{ width: columnWidths.timestamp }}>
                        {row.timestamp ? format(new Date(row.timestamp), 'yyyy-MM-dd HH:mm:ss') : 'N/A'}
                      </div>
                    </div>
                  ))}
                  {totalPages > 1 && isFilterApplied && (
                    <div className="flex flex-col sm:flex-row justify-between items-center p-4 bg-gray-50 border-t border-gray-200">
                      <button
                        onClick={() => {
                          setCurrentPage((prev) => {
                            const newPage = Math.max(prev - 1, 1);
                            if (newPage !== prev) fetchAlarms(newPage);
                            return newPage;
                          });
                        }}
                        disabled={currentPage === 1}
                        className="px-4 py-1 bg-white border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50 flex items-center w-full sm:w-auto"
                      >
                        <ChevronLeft size={16} className="mr-1" />
                        Previous
                      </button>
                      <span className="text-sm text-gray-600">Page {currentPage} of {totalPages}</span>
                      <button
                        onClick={() => {
                          setCurrentPage((prev) => {
                            const newPage = Math.min(prev + 1, totalPages);
                            if (newPage !== prev) fetchAlarms(newPage);
                            return newPage;
                          });
                        }}
                        disabled={currentPage === totalPages}
                        className="px-4 py-1 bg-white border border-gray-300 rounded-md text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50 flex items-center w-full sm:w-auto"
                      >
                        Next
                        <ChevronRight size={16} className="ml-1" />
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-center p-8">
                  {isFilterApplied ? 'No Data Found' : 'Please click Apply to view the current applied filter data'}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>

      {showDeleteModal && (
        <Draggable>
          <div className="fixed inset-0 flex items-center justify-center z-50 cursor-move ">
            <div className="bg-white/95 backdrop-blur-sm p-6 rounded-2xl shadow-2xl w-full max-w-md border border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900 mb-2 flex items-center">
                🗂️ Confirm Archiving
              </h2>

              <p className="text-gray-700 text-sm mb-4">
                You are about to <strong>archive {totalAlarmsCount}</strong> alarm(s) from the{' '}
                <strong>{categoryFilter}</strong> category.
              </p>

              <div className="bg-gray-50 rounded-xl p-3 mb-4 text-sm text-gray-800 border border-gray-200">
                <div>
                  <span className="font-medium">📅 Date Range:</span>{' '}
                  {tableStartDate ? format(tableStartDate, 'dd/MM/yyyy HH:mm') : 'N/A'} →{' '}
                  {tableEndDate ? format(tableEndDate, 'dd/MM/yyyy HH:mm') : 'N/A'}
                </div>
                <div>
                  <span className="font-medium">🖥️ Node:</span> {nodeNameFilter || 'All Nodes'}
                </div>
              </div>

              {/* 🚨 Warning Section */}
              <div className="bg-yellow-50 border border-yellow-300 rounded-xl p-3 mb-4 text-sm text-yellow-800 flex items-start space-x-2">
                <span className="text-yellow-600 mt-0.5">⚠️</span>
                <p>
                  <strong>Note:</strong> This action will archive <em>all</em> alarms that match the filters,
                  including those <strong>not visible on the current page</strong>.
                </p>
              </div>

              <label className="block text-sm font-medium text-gray-700 mb-2">
                Enter Password to Confirm:
              </label>
              <input
                type="password"
                value={userPassword}
                onChange={(e) => setUserPassword(e.target.value)}
                onKeyDown={handlePasswordKeyDown}
                className="w-full p-3 border border-gray-300 rounded-xl mb-4 focus:outline-none focus:ring-2 focus:ring-red-600"
                placeholder="Your password"
                disabled={isDeleting}
                ref={passwordInputRef}
              />

              <label className="flex items-start space-x-2 mb-5">
                <input
                  type="checkbox"
                  checked={isConfirmed}
                  onChange={(e) => setIsConfirmed(e.target.checked)}
                  className="mt-1 cursor-pointer accent-red-600"
                  disabled={isDeleting}
                />
                <span className="text-sm text-gray-700 leading-snug">
                  I confirm that I want to archive all alarms listed above.
                </span>
              </label>

              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => {
                    setShowDeleteModal(false);
                    setUserPassword('');
                    setIsConfirmed(false);
                  }}
                  className="px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 transition-all duration-200 cursor-pointer"
                  disabled={isDeleting}
                >
                  Cancel
                </button>

                <button
                  onClick={handleDeleteAlarms}
                  className={`px-4 py-2 text-sm bg-red-600 text-white rounded-xl font-medium hover:bg-red-700 flex items-center transition-all duration-200 ${
                    isDeleting ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                  disabled={isDeleting}
                >
                  {isDeleting ? (
                    <>
                      <RefreshCw size={16} className="animate-spin mr-2" />
                      Archiving...
                    </>
                  ) : (
                    'Archive'
                  )}
                </button>
              </div>
            </div>
          </div>
        </Draggable>
      )}



      {showExportLimitModal && (
        <Draggable>
          <div
            className="fixed inset-0 flex items-center justify-center z-50 cursor-move"
            role="dialog"
            aria-labelledby="export-limit-modal-title"
            aria-modal="true"
            onKeyDown={(e) => {
              if (e.key === 'Escape') handleExportCancel();
              e.stopPropagation();
            }}
            tabIndex={-1}
          >
            <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl border border-gray-200">
              <h2
                id="export-limit-modal-title"
                className="text-lg font-semibold text-gray-900 mb-2 flex items-center"
              >
                ⚠️ Export Limit Reached
              </h2>

              <p className="text-gray-700 text-sm mb-4">
                Found <span className="font-semibold text-red-600">{exportTotalCount.toLocaleString()}</span>{' '}
                alarms — that’s over the <strong>10,000</strong> limit.
              </p>

              <div className="bg-gray-50 rounded-xl p-3 mb-4 text-sm text-gray-800 border border-gray-200">
                <div><span className="font-medium">Date Range:</span>{' '}
                  {tableStartDate ? format(new Date(tableStartDate), 'dd/MM/yyyy HH:mm') : 'N/A'} →{' '}
                  {tableEndDate ? format(new Date(tableEndDate), 'dd/MM/yyyy HH:mm') : 'N/A'}
                </div>
                <div><span className="font-medium">Node:</span> {nodeNameFilter || 'All Nodes'}</div>
                <div><span className="font-medium">Category:</span> {categoryFilter || 'All'}</div>
              </div>

              <p className="text-gray-600 text-sm mb-5 leading-relaxed">
                You can only export up to <strong>10,000 alarms</strong> at a time.
                Would you like to continue and export just the first 10,000 alarms?
              </p>

              <div className="flex justify-end space-x-2">
                <button
                  onClick={handleExportCancel}
                  className="px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-all duration-200 cursor-pointer"
                  aria-label="Cancel export"
                >
                  Cancel
                </button>
                <button
                  onClick={handleExportProceed}
                  className="px-4 py-2 text-sm bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-all duration-200 cursor-pointer"
                  aria-label="Proceed with exporting 10,000 alarms"
                >
                  Export 10,000
                </button>
              </div>
            </div>
          </div>
        </Draggable>
      )}
   
      
       
    </div>
  );
};

export default Alarms;