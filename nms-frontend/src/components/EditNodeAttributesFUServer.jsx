import React, { useRef, useState, useEffect } from 'react';
import axios from 'axios';
import Draggable from 'react-draggable';
import { API_BASE_URL } from '../config';
import { toast } from 'react-toastify';
import { AlertCircle, X, RefreshCw } from 'lucide-react';
import usePingCheck from './usePingCheck';
import io from 'socket.io-client';

// IPv4 validation regex
const ipv4Regex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

// Define valid oidKeys
const oidKeys = [
  'stationPrimaryIP',
  'stationType',
  'stationSubnet',
  'stationGateway',
  'sntp_GNSS_Server1_IP',
  'snmpCommunity',
  'snmpManagerIP',
  'serverType',
  'primaryServer1IP',
  'secondaryServer1IP',
].filter(key => key);

// Generate IP addresses
const generateIpAddresses = (station_primary_id) => {
  try {
    const id = parseInt(station_primary_id);
       const MAX_ID = 254 * 128;


      if (isNaN(id) || id < 1) throw new Error('Station Primary ID must be a positive number.');
      if (id === 255) throw new Error('Station Primary ID 255 is not allowed.');
    if (id > MAX_ID) throw new Error(`Station Primary ID must not exceed ${MAX_ID}.`);

    const primaryBase = '192.168.1.0';
    const secondaryBase = '192.168.128.0';

    let ipPartsPrimary = primaryBase.split('.');
    let ipPartsSecondary = secondaryBase.split('.');

    let thirdOctetIncrement = 0;
    let fourthOctet = id;

    if (id > 254) {
      const hex = id.toString(16).toUpperCase().padStart(4, '0');
      thirdOctetIncrement = parseInt(hex.slice(0, 2), 16);
      fourthOctet = parseInt(hex.slice(2, 4), 16);
      if (fourthOctet === 0 || fourthOctet === 255) {
        throw new Error('Station Primary ID generates an IP address ending in 0 or 255, which is not allowed.');
      }
    }

    ipPartsPrimary[2] = (parseInt(ipPartsPrimary[2]) + thirdOctetIncrement).toString();
    ipPartsPrimary[3] = fourthOctet.toString();
    ipPartsSecondary[2] = (parseInt(ipPartsSecondary[2]) + thirdOctetIncrement).toString();
    ipPartsSecondary[3] = fourthOctet.toString();

    const primary_ip = ipPartsPrimary.join('.');
    const secondary_ip = ipPartsSecondary.join('.');

    const isValidIP = (ip) =>
      /^(\d{1,3}\.){3}\d{1,3}$/.test(ip) && ip.split('.').every((num) => parseInt(num) <= 255);

    if (!isValidIP(primary_ip) || !isValidIP(secondary_ip)) {
      throw new Error('Station Primary ID generates an invalid IP address.');
    }

    return { primary_ip, secondary_ip };
  } catch (error) {
    console.error(`Error generating IPs for station_primary_id ${station_primary_id}:`, error.message);
    return { primary_ip: null, secondary_ip: null };
  }
};

// Extract ID from IP address
const extractIdFromIp = (ip) => {
  if (!ip || !ipv4Regex.test(ip)) return null;
  const parts = ip.split('.');
  const thirdOctet = parseInt(parts[2]);
  const fourthOctet = parseInt(parts[3]);

  if ((parts[0] === '192' && parts[1] === '168' && (thirdOctet >= 1 || thirdOctet >= 128))) {
    if (fourthOctet > 0 && fourthOctet < 255) {
      if (thirdOctet === 1 || thirdOctet === 128) {
        return fourthOctet.toString();
      }
      // const id = (thirdOctet * 256) + fourthOctet;
      const id = (thirdOctet - 1) * 256 + fourthOctet;

      if (id <= 65535 && id > 0) {
        return id.toString();
      }
    }
  }
  return null;
};



const EditNodeAttributesFUServer = ({ showModal, closeModal, nodeData, setNodeData }) => {
  const modalRef = useRef(null);
  const stationNameRef = useRef(null);
  const divisionNameRef = useRef(null);
  const stationModeRef = useRef(null);
  const stationIdRef = useRef(null);
  const stationIpRef = useRef(null);
  const subnetRef = useRef(null);
  const gatewayRef = useRef(null);
  const sntpGnsServerIp1Ref = useRef(null);
  const snmpManagerIpRef = useRef(null);
  const snmpCommunityRef = useRef(null);
  const serverTypeRef = useRef(null);
  const standbyServerIpRef = useRef(null);
  const initialNodeDataRef = useRef(null); // Store initial nodeData

  const [primaryData, setPrimaryData] = useState({
    station_name: '',
    station_mode: '',
    station_ip: '',
    subnet: '',
    gateway: '',
    sntp_gns_server_ip1: '',
    snmp_manager_ip: '',
    snmp_community: '',
    server_type: '',
    standby_server_ip: '',
    station_id: '',
    division_name: '',
  });
  const [secondaryData, setSecondaryData] = useState({
    station_name: '',
    station_mode: '',
    station_ip: '',
    subnet: '',
    gateway: '',
    sntp_gns_server_ip1: '',
    snmp_manager_ip: '',
    snmp_community: '',
    server_type: '',
    standby_server_ip: '',
    station_id: '',
    division_name: '',
  });
  const [errors, setErrors] = useState([]);
  const [highlightedFields, setHighlightedFields] = useState([]);
  const [localStationIp, setLocalStationIp] = useState('');
  const [localSecondaryIp, setLocalSecondaryIp] = useState('');
  const [localCommunity, setLocalCommunity] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasMappedClients, setHasMappedClients] = useState(null); // New state for mapped clients
  const [mappedClientNames, setMappedClientNames] = useState(''); // Store client names for error message



  // Initialize Socket.IO connection
  const [socket, setSocket] = useState(null);
  useEffect(() => {
    const newSocket = io(API_BASE_URL, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });

    newSocket.on('connect', () => {
      // console.log('Socket connected:', newSocket.id);
    });

    newSocket.on('connect_error', (error) => {
      console.error('Socket connection error:', error.message);
      toast.error('Failed to connect to server for ping checks.');
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
      // console.log('Socket disconnected');
    };
  }, []);

  // Use the ping check hook
  const { checkIps, pingStatus } = usePingCheck(socket);


  // Check for mapped clients when modal opens
  useEffect(() => {
    if (!showModal || !nodeData || !nodeData.primary?.station_id) return;

    const checkMappedClients = async () => {
      try {
        const response = await axios.get(
          `${API_BASE_URL}/api/hierarchical-data/check-mapped-clients/${nodeData.primary.station_id}`,
          { withCredentials: true }
        );
        setHasMappedClients(response.data.hasMappedClients);
        setMappedClientNames(response.data.clientNames || '');
      } catch (error) {
        console.error('Error checking mapped clients:', error);
        toast.error('Failed to check for mapped clients.');
      }
    };

    checkMappedClients();
  }, [showModal, nodeData]);



  // Error-to-field mapping
  const errorFieldMapping = {
    'Station Name is required for Primary.': { field: 'station_name', ref: stationNameRef },
    'Station Name is required for Secondary.': { field: 'station_name', ref: stationNameRef },
    'Station ID is required for Primary.': { field: 'station_id', ref: stationIdRef },
    'Station ID is required for Secondary.': { field: 'station_id', ref: stationIdRef },
    'SNMP Community is required for Primary.': { field: 'snmp_community', ref: snmpCommunityRef },
    'SNMP Community is required for Secondary.': { field: 'snmp_community', ref: snmpCommunityRef },
    'Station Mode is required for Primary.': { field: 'station_mode', ref: stationModeRef },
    'Station Mode is required for Secondary.': { field: 'station_mode', ref: stationModeRef },
    'Server Type is required for Primary.': { field: 'server_type', ref: serverTypeRef },
    'Server Type is required for Secondary.': { field: 'server_type', ref: serverTypeRef },
    'Standby Server IP is required for Primary.': { field: 'standby_server_ip', ref: standbyServerIpRef },
    'Standby Server IP is required for Secondary.': { field: 'standby_server_ip', ref: standbyServerIpRef },
    'Valid IPv4 address is required for Station IP (Primary)': { field: 'station_id', ref: stationIdRef },
    'Valid IPv4 address is required for Station IP (Secondary)': { field: 'station_id', ref: stationIdRef },
    'Invalid IPv4 address for Subnet (Primary)': { field: 'subnet', ref: subnetRef },
    'Invalid IPv4 address for Subnet (Secondary)': { field: 'subnet', ref: subnetRef },
    'Invalid IPv4 address for Gateway (Primary)': { field: 'gateway', ref: gatewayRef },
    'Invalid IPv4 address for Gateway (Secondary)': { field: 'gateway', ref: gatewayRef },
    'Invalid IPv4 address for SNTP GNS Server IP (Primary)': { field: 'sntp_gns_server_ip1', ref: sntpGnsServerIp1Ref },
    'Invalid IPv4 address for SNTP GNS Server IP (Secondary)': { field: 'sntp_gns_server_ip1', ref: sntpGnsServerIp1Ref },
    'Invalid IPv4 address for Manager IP (Primary)': { field: 'snmp_manager_ip', ref: snmpManagerIpRef },
    'Invalid IPv4 address for Manager IP (Secondary)': { field: 'snmp_manager_ip', ref: snmpManagerIpRef },
    'Valid IPv4 address is required for Standby Server IP (Primary)': { field: 'standby_server_ip', ref: standbyServerIpRef },
    'Valid IPv4 address is required for Standby Server IP (Secondary)': { field: 'standby_server_ip', ref: standbyServerIpRef },
    'Standby Server IP cannot be the same as Station IP': { field: 'standby_server_ip', ref: standbyServerIpRef },
    'Invalid Standby Server IP: Must be in 192.168.1.x or 192.168.128.x subnet': { field: 'standby_server_ip', ref: standbyServerIpRef },
    'Invalid Standby Server IP: Unable to generate valid secondary IP': { field: 'standby_server_ip', ref: standbyServerIpRef },
    'Station Name already exists !.': { field: 'station_name', ref: stationNameRef },
    'Station IP already exists !.': { field: 'station_id', ref: stationIdRef },
    'Standby Server IP already exists !.': { field: 'standby_server_ip', ref: standbyServerIpRef },
    'Station ID must be an integer': { field: 'station_id', ref: stationIdRef },
    'Invalid Station ID: Unable to generate valid IP addresses': { field: 'station_id', ref: stationIdRef },
    'Failed to validate station name/IP uniqueness.': { field: 'station_name', ref: stationNameRef },
    'Invalid or missing primary IP address.': { field: 'station_id', ref: stationIdRef },
    'Missing SNMP community string.': { field: 'snmp_community', ref: snmpCommunityRef },
  };

  const dismissError = () => {
    if (errors.length > 0) {
      const firstError = errors[0];
      const fieldInfo = errorFieldMapping[firstError];
      if (fieldInfo) {
        fieldInfo.ref.current?.focus();
      }
    }
    setErrors([]);
    setHighlightedFields([]);
  };

  const fetchSnmpData = async (ip, community, isPrimary = true) => {
    if (!ip || !ipv4Regex.test(ip)) {
      console.error(`Invalid or missing IP address for ${isPrimary ? 'Primary' : 'Secondary'} server: ${ip}`);
      // toast.error(`Invalid or missing IP address for ${isPrimary ? 'Primary' : 'Secondary'} server.`);
      setIsLoading(false);
      return;
    }
    if (!community) {
      console.error(`Missing community string for ${isPrimary ? 'Primary' : 'Secondary'} server`);
      // toast.error(`Missing community string for ${isPrimary ? 'Primary' : 'Secondary'} server.`);
      setIsLoading(false);
      return;
    }
    if (!['FNMUX FIELD UNIT', 'FNMUX CENTRAL UNIT'].includes(nodeData.type)) {
      console.error(`Invalid deviceType: ${nodeData.type}`);
      // toast.error(`Invalid device type: ${nodeData.type}`);
      setIsLoading(false);
      closeModal();
      return;
    }

    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/snmp/get-data`,
        {
          ip,
          community,
          oidKeys,
          deviceType: nodeData.type,
          category: 'station_info',
        },
        { withCredentials: true }
      );

      const { results, failedOids } = response.data;

      if (failedOids.length > 0) {
        console.warn(`Failed to fetch ${failedOids.length} OIDs for ${ip}:`, failedOids);
        // failedOids.forEach(({ oidKey, error }) => {
        //   toast.warn(`Failed to fetch ${oidKey} for ${isPrimary ? 'Primary' : 'Secondary'} server: ${error}`);
        // });
      }

      const mappedData = {
        station_name: initialNodeDataRef.current.primary?.station_name || initialNodeDataRef.current.secondary?.station_name || initialNodeDataRef.current.name || '',
        station_mode: results.stationType === '1' ? 'Server' : results.stationType === '2' ? 'Client' : '',
        station_ip: results.stationPrimaryIP || '',
        subnet: results.stationSubnet || '',
        gateway: results.stationGateway || '',
        sntp_gns_server_ip1: results.sntp_GNSS_Server1_IP || '',
        snmp_manager_ip: results.snmpManagerIP || '',
        snmp_community: results.snmpCommunity || '',
        server_type: results.serverType === '1' ? 'primary' : results.serverType === '2' ? 'standby_secondary' : '',
        standby_server_ip:
          results.serverType === '1'
            ? results.secondaryServer1IP || ''
            : results.serverType === '2'
            ? results.primaryServer1IP || ''
            : '',
        station_id: initialNodeDataRef.current.primary?.station_id || initialNodeDataRef.current.secondary?.station_id || '',
        division_name: initialNodeDataRef.current.primary?.division_name || initialNodeDataRef.current.secondary?.division_name || '',
      };

      if (isPrimary) {
        setPrimaryData(mappedData);
        setLocalStationIp(results.stationPrimaryIP || '');
        setLocalCommunity(results.snmpCommunity || '');
      } else {
        setSecondaryData(mappedData);
        setLocalSecondaryIp(results.stationPrimaryIP || '');
      }

      setNodeData((prev) => ({
        ...prev,
        name: mappedData.station_name || prev.name,
        primary: isPrimary ? mappedData : prev.primary,
        secondary: !isPrimary ? mappedData : prev.secondary,
      }));
    } catch (error) {
      console.error(`Error fetching SNMP data for ${ip}:`, error);

      if (error.response?.status === 503) {
        closeModal();
      }
    }
  };

  const handleRefresh = async () => {
    if (isRefreshing || isSaving) {
      console.error('Refresh or save in progress');
      return;
    }

    setIsRefreshing(true);
    setErrors([]);
    setHighlightedFields([]);

    try {
      const primaryIp = initialNodeDataRef.current.primary?.station_ip;
      const secondaryIp = initialNodeDataRef.current.secondary?.station_ip;
      const community = initialNodeDataRef.current.primary?.snmp_community || initialNodeDataRef.current.primary?.community || 'public';



      // Perform ping checks
      const isReachable = await checkIps(primaryIp, secondaryIp);
      // toast.info(`Ping check: ${primaryIp}, ${secondaryIp || 'N/A'}, Reachable: ${isReachable}`);
      if (!isReachable) {
        setErrors(['Device unreachable !! please check device connectivity']);
        setHighlightedFields(['station_id']);
        setIsRefreshing(false);
        return;
      }
      
      await fetchSnmpData(primaryIp, community, true);
      if (secondaryIp) {
        await fetchSnmpData(secondaryIp, community, false);
      }
      toast.success('Node attributes refreshed successfully');
    } catch (err) {
      console.error('Error refreshing node attributes:', err);
      setErrors([err.message || 'Failed to refresh node attributes']);
      // toast.error(err.message || 'Failed to refresh node attributes');
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (!showModal || !nodeData) {
      return;
    }

    const initializeModal = async () => {
      setIsLoading(true);
      initialNodeDataRef.current = { ...nodeData }; // Store initial nodeData
      if (process.env.NODE_ENV === 'development') {
        // console.log('nodeData in initializeModal:', nodeData);
      }
      const primaryIp = nodeData.primary?.station_ip;
      const secondaryIp = nodeData.secondary?.station_ip;
      const community = nodeData.primary?.snmp_community || nodeData.primary?.community || 'public';

      setPrimaryData({
        station_name: nodeData.primary?.station_name || nodeData.name || '',
        station_mode: '',
        station_ip: '',
        subnet: '',
        gateway: '',
        sntp_gns_server_ip1: '',
        snmp_manager_ip: '',
        snmp_community: '',
        server_type: '',
        standby_server_ip: '',
        station_id: nodeData.primary?.station_id || '',
        division_name: nodeData.primary?.division_name || '',
      });
      setSecondaryData({
        station_name: nodeData.secondary?.station_name || nodeData.name || '',
        station_mode: '',
        station_ip: '',
        subnet: '',
        gateway: '',
        sntp_gns_server_ip1: '',
        snmp_manager_ip: '',
        snmp_community: '',
        server_type: '',
        standby_server_ip: '',
        station_id: nodeData.secondary?.station_id || '',
        division_name: nodeData.secondary?.division_name || '',
      });
      setLocalStationIp('');
      setLocalSecondaryIp('');
      setErrors([]);
      setHighlightedFields([]);

      await fetchSnmpData(primaryIp, community, true);
      if (secondaryIp) {
        await fetchSnmpData(secondaryIp, community, false);
      }
      setIsLoading(false);
    };

    initializeModal();
  }, [showModal]);

  // Validation functions
  const validateIPv4 = (value) => (value ? ipv4Regex.test(value) : true);
  const validateInteger = (value) => /^\d*$/.test(value);
  const validateIPv4WithZero = (value) => (value ? value === '0.0.0.0' || ipv4Regex.test(value) : true);

  // Change handlers
  const handleStationIdChange = (e) => {
    const value = e.target.value;
      const MAX_ID = 254 * 128;

    // If changing from Server to Client, check for mapped clients
    if (hasMappedClients) { 
      setErrors([`Cannot change station ID when clients (${mappedClientNames}) are mapped to the server`]);
      setHighlightedFields(['station_id']);
      // toast.error(`Cannot change station mode when clients are mapped to this server: ${mappedClientNames}`);
      return;
    }    

    if (!validateInteger(value)) {
      setErrors(['Station ID must be an integer']);
      setHighlightedFields(['station_id']);
      return;
    }
    if (parseInt(value) < 1 || parseInt(value) > MAX_ID) {
      setErrors([`Station ID must be between 1 and ${MAX_ID}`]);
      setHighlightedFields(['station_id']);
      return;
    }
    setPrimaryData((prev) => ({ ...prev, station_id: value }));
    setSecondaryData((prev) => ({ ...prev, station_id: value }));
    setErrors([]);
    setHighlightedFields([]);

    if (value) {
      const { primary_ip, secondary_ip } = generateIpAddresses(value);
      if (primary_ip && secondary_ip) {
        setPrimaryData((prev) => ({ ...prev, station_ip: primary_ip }));
        setSecondaryData((prev) => ({ ...prev, station_ip: secondary_ip }));
        setErrors([]);
        setHighlightedFields([]);
      } else {
        setErrors(['Invalid Station ID: Unable to generate valid IP addresses']);
        setHighlightedFields(['station_id']);
      }
    } else {
      setPrimaryData((prev) => ({ ...prev, station_ip: '' }));
      setSecondaryData((prev) => ({ ...prev, station_ip: '' }));
      setErrors([]);
      setHighlightedFields([]);
    }
  };

  const handleStationIpChange = (e) => {
    const value = e.target.value;
    setPrimaryData((prev) => ({ ...prev, station_ip: value }));
    if (value && !validateIPv4(value)) {
      setErrors(['Invalid IPv4 address for Station IP (Primary)']);
      setHighlightedFields(['station_id']);
    } else {
      setErrors([]);
      setHighlightedFields([]);
    }
  };

  const handleSubnetChange = (e) => {
    const value = e.target.value;
    setPrimaryData((prev) => ({ ...prev, subnet: value }));
    setSecondaryData((prev) => ({ ...prev, subnet: value }));
    if (value && !validateIPv4(value)) {
      setErrors(['Invalid IPv4 address for Subnet (Primary)']);
      setHighlightedFields(['subnet']);
    } else {
      setErrors([]);
      setHighlightedFields([]);
    }
  };

  const handleGatewayChange = (e) => {
    const value = e.target.value;
    setPrimaryData((prev) => ({ ...prev, gateway: value }));
    setSecondaryData((prev) => ({ ...prev, gateway: value }));
    if (value && !validateIPv4(value)) {
      setErrors(['Invalid IPv4 address for Gateway (Primary)']);
      setHighlightedFields(['gateway']);
    } else {
      setErrors([]);
      setHighlightedFields([]);
    }
  };

  const handleSntpGnsServerIp1Change = (e) => {
    const value = e.target.value;
    setPrimaryData((prev) => ({ ...prev, sntp_gns_server_ip1: value }));
    setSecondaryData((prev) => ({ ...prev, sntp_gns_server_ip1: value }));
    if (value && !validateIPv4(value)) {
      setErrors(['Invalid IPv4 address for SNTP GNS Server IP (Primary)']);
      setHighlightedFields(['sntp_gns_server_ip1']);
    } else {
      setErrors([]);
      setHighlightedFields([]);
    }
  };

  const handleSnmpManagerIpChange = (e) => {
    const value = e.target.value;
    setPrimaryData((prev) => ({ ...prev, snmp_manager_ip: value }));
    setSecondaryData((prev) => ({ ...prev, snmp_manager_ip: value }));
    if (value && !validateIPv4(value)) {
      setErrors(['Invalid IPv4 address for Manager IP (Primary)']);
      setHighlightedFields(['snmp_manager_ip']);
    } else {
      setErrors([]);
      setHighlightedFields([]);
    }
  };

  const handleStandbyServerIpChange = (e) => {
    const value = e.target.value;
    let secondaryValue = '';

    if (value && value !== '0.0.0.0' && validateIPv4(value)) {
      const id = extractIdFromIp(value);
      if (id) {
        const { secondary_ip } = generateIpAddresses(id);
        if (secondary_ip) {
          secondaryValue = secondary_ip;
        } else {
          setErrors(['Invalid Standby Server IP: Unable to generate valid secondary IP']);
          setHighlightedFields(['standby_server_ip']);
          return;
        }
      } else {
        setErrors(['Invalid Standby Server IP: Must be in 192.168.1.x or 192.168.128.x subnet']);
        setHighlightedFields(['standby_server_ip']);
        return;
      }
    } else if (value === '0.0.0.0') {
      secondaryValue = '0.0.0.0';
    }

    setPrimaryData((prev) => ({ ...prev, standby_server_ip: value }));
    setSecondaryData((prev) => ({ ...prev, standby_server_ip: secondaryValue }));

    if (value && !validateIPv4WithZero(value)) {
      setErrors(['Invalid IPv4 address for Standby Server IP (Primary)']);
      setHighlightedFields(['standby_server_ip']);
    } else if (value === primaryData.station_ip) {
      setErrors(['Standby Server IP cannot be the same as Station IP']);
      setHighlightedFields(['standby_server_ip']);
    } else {
      setErrors([]);
      setHighlightedFields([]);
    }
  };

  const handleStationNameChange = (e) => {
    const value = e.target.value;
    setPrimaryData((prev) => ({ ...prev, station_name: value }));
    setSecondaryData((prev) => ({ ...prev, station_name: value }));
    setErrors([]);
    setHighlightedFields([]);
  };

  const handleDivisionNameChange = (e) => {
    const value = e.target.value;
    setPrimaryData((prev) => ({ ...prev, division_name: value }));
    setSecondaryData((prev) => ({ ...prev, division_name: value }));
    setErrors([]);
    setHighlightedFields([]);
  };

  const handleStationModeChange = (e) => {
    const value = e.target.value;

    // If changing from Server to Client, check for mapped clients
    if (primaryData.station_mode === 'Server' && value === 'Client' && hasMappedClients) {
      setErrors([`Cannot change station mode when clients (${mappedClientNames}) are mapped to the server`]);
      setHighlightedFields(['station_mode']);
      // toast.error(`Cannot change station mode when clients are mapped to this server: ${mappedClientNames}`);
      return;
    }    
    setPrimaryData((prev) => ({ ...prev, station_mode: value }));
    setSecondaryData((prev) => ({ ...prev, station_mode: value }));
    setErrors([]);
    setHighlightedFields([]);
  };

  const handleSnmpCommunityChange = (e) => {
    const value = e.target.value;
    setPrimaryData((prev) => ({ ...prev, snmp_community: value }));
    setSecondaryData((prev) => ({ ...prev, snmp_community: value }));
    setErrors([]);
    setHighlightedFields([]);
  };

  const handleServerTypeChange = (e) => {
    const value = e.target.value;
    setPrimaryData((prev) => ({ ...prev, server_type: value }));
    setSecondaryData((prev) => ({ ...prev, server_type: value }));
    setErrors([]);
    setHighlightedFields([]);
  };

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);

    const newErrors = [];
    const newHighlightedFields = [];

    // Step 1: Validate required fields
    const requiredFields = [
      { key: 'station_name', primaryValue: primaryData.station_name, secondaryValue: secondaryData.station_name, label: 'Station Name' },
      { key: 'station_id', primaryValue: primaryData.station_id, secondaryValue: secondaryData.station_id, label: 'Station ID' },
      { key: 'snmp_community', primaryValue: primaryData.snmp_community, secondaryValue: secondaryData.snmp_community, label: 'SNMP Community' },
      { key: 'station_mode', primaryValue: primaryData.station_mode, secondaryValue: secondaryData.station_mode, label: 'Station Mode' },
      { key: 'server_type', primaryValue: primaryData.server_type, secondaryValue: secondaryData.server_type, label: 'Server Type' },
    ];

    for (const field of requiredFields) {
      if (!field.primaryValue) {
        newErrors.push(`${field.label} is required for Primary.`);
        newHighlightedFields.push(field.key);
      }
      if (!field.secondaryValue) {
        newErrors.push(`${field.label} is required for Secondary.`);
        newHighlightedFields.push(field.key);
      }
    }

    // Step 2: Validate IP fields
    const ipFields = [
      { key: 'station_ip', primaryValue: primaryData.station_ip, secondaryValue: secondaryData.station_ip, required: true, label: 'Station IP', validate: validateIPv4 },
      { key: 'subnet', primaryValue: primaryData.subnet, secondaryValue: secondaryData.subnet, required: false, label: 'Subnet', validate: validateIPv4 },
      { key: 'gateway', primaryValue: primaryData.gateway, secondaryValue: secondaryData.gateway, required: false, label: 'Gateway', validate: validateIPv4 },
      { key: 'sntp_gns_server_ip1', primaryValue: primaryData.sntp_gns_server_ip1, secondaryValue: secondaryData.sntp_gns_server_ip1, required: false, label: 'SNTP GNS Server IP', validate: validateIPv4 },
      { key: 'snmp_manager_ip', primaryValue: primaryData.snmp_manager_ip, secondaryValue: secondaryData.snmp_manager_ip, required: false, label: 'Manager IP', validate: validateIPv4 },
      { key: 'standby_server_ip', primaryValue: primaryData.standby_server_ip, secondaryValue: secondaryData.standby_server_ip, required: false, label: getStandbyLabel(primaryData.server_type), validate: validateIPv4WithZero },
    ];

    for (const field of ipFields) {
      if (field.required && (!field.primaryValue || !field.validate(field.primaryValue))) {
        newErrors.push(`Valid IPv4 address is required for ${field.label} (Primary)`);
        newHighlightedFields.push(field.key === 'station_ip' ? 'station_id' : field.key);
      }
      if (!field.required && field.primaryValue && !field.validate(field.primaryValue)) {
        newErrors.push(`Invalid IPv4 address for ${field.label} (Primary)`);
        newHighlightedFields.push(field.key);
      }
      if (field.required && (!field.secondaryValue || !field.validate(field.secondaryValue))) {
        newErrors.push(`Valid IPv4 address is required for ${field.label} (Secondary)`);
        newHighlightedFields.push(field.key === 'station_ip' ? 'station_id' : field.key);
      }
      if (!field.required && field.secondaryValue && !field.validate(field.secondaryValue)) {
        newErrors.push(`Invalid IPv4 address for ${field.label} (Secondary)`);
        newHighlightedFields.push(field.key);
      }
      if (field.key === 'standby_server_ip' && field.primaryValue === primaryData.station_ip) {
        newErrors.push(`${field.label} cannot be the same as Station IP`);
        newHighlightedFields.push('standby_server_ip');
      }
    }


      const primaryIp = localStationIp;
      const secondaryIp = localSecondaryIp;



    const isReachable = await checkIps(primaryIp, secondaryIp);
    if (!isReachable) {
        setErrors(['Device unreachable !! please check device connectivity']);
      setHighlightedFields(['station_id']);
      setIsSaving(false);
      return;
    }




    // Step 3: Check for duplicates before SNMP SET
    if (newErrors.length === 0) {
      try {
        const response = await axios.get(`${API_BASE_URL}/api/hierarchical-data`, { withCredentials: true });
        const nodes = response.data;

        // Check name
        const inputName = primaryData.station_name.trim();
        const duplicateName = nodes.find(
          (node) => node.name && node.name.trim() === inputName && String(node.id) !== String(nodeData.id)
        );
        if (duplicateName) {
          newErrors.push('A node with Station Name already exists !.');
          newHighlightedFields.push('station_name');
        }

        if (newErrors.length > 0) {
          setErrors(newErrors);
          setHighlightedFields([...new Set(newHighlightedFields)]);
          setIsSaving(false);
          return;
        }

        // Check station_ip
        const duplicateStationIp = nodes.find(
          (node) =>
            (node.primary_ip === primaryData.station_ip || node.secondary_ip === primaryData.station_ip) &&
            String(node.id) !== String(nodeData.id)
        );
        if (duplicateStationIp) {
          newErrors.push('A node with Station IP already exists !.');
          newHighlightedFields.push('station_id');
        }

        // Check secondary station_ip
        if (secondaryData.station_ip && secondaryData.station_ip !== '0.0.0.0') {
          const duplicateSecondaryIp = nodes.find(
            (node) =>
              (node.primary_ip === secondaryData.station_ip || node.secondary_ip === secondaryData.station_ip) &&
              String(node.id) !== String(nodeData.id)
          );
          if (duplicateSecondaryIp) {
            newErrors.push('A node with Secondary Station IP already exists !.');
            newHighlightedFields.push('station_id');
          }
        }

        // Check station_primary_id
        if (primaryData.station_id && primaryData.station_id !== initialNodeDataRef.current.primary?.station_id) {
          const duplicateStationId = nodes.find(
            (node) => node.station_primary_id === primaryData.station_id && String(node.id) !== String(nodeData.id)
          );
          if (duplicateStationId) {
            newErrors.push('A node with Station Primary ID already exists !.');
            newHighlightedFields.push('station_id');
          }
        }

        if (newErrors.length > 0) {
          setErrors(newErrors);
          setHighlightedFields([...new Set(newHighlightedFields)]);
          setIsSaving(false);
          return;
        }
      } catch (error) {
        console.error('Error checking station name/IP uniqueness:', error);
        newErrors.push('Failed to validate station name/IP uniqueness.');
        newHighlightedFields.push('station_name');
        setErrors(newErrors);
        setHighlightedFields([...new Set(newHighlightedFields)]);
        setIsSaving(false);
        return;
      }
    } else {
      setErrors(newErrors);
      setHighlightedFields([...new Set(newHighlightedFields)]);
      setIsSaving(false);
      return;
    }

    // Step 4: Prepare SNMP SET operations
    const primarySetOperations = [
      {
        oidKey: 'stationSubnet',
        value: primaryData.subnet && validateIPv4(primaryData.subnet) ? primaryData.subnet : null,
        type: 'ipaddress',
      },
      {
        oidKey: 'stationGateway',
        value: primaryData.gateway && validateIPv4(primaryData.gateway) ? primaryData.gateway : null,
        type: 'ipaddress',
      },
      {
        oidKey: 'sntp_GNSS_Server1_IP',
        value: primaryData.sntp_gns_server_ip1 && validateIPv4(primaryData.sntp_gns_server_ip1) ? primaryData.sntp_gns_server_ip1 : null,
        type: 'ipaddress',
      },
      {
        oidKey: 'snmpManagerIP',
        value: primaryData.snmp_manager_ip && validateIPv4(primaryData.snmp_manager_ip) ? primaryData.snmp_manager_ip : null,
        type: 'ipaddress',
      },
      { oidKey: 'snmpCommunity', value: primaryData.snmp_community, type: 'string' },
      { oidKey: 'stationPrimaryIP', value: primaryData.station_ip, type: 'ipaddress' },
      { oidKey: 'serverType', value: primaryData.server_type === 'primary' ? 1 : 2, type: 'integer' },
        { oidKey: 'stationType', value: primaryData.station_mode === 'Server' ? 1 : primaryData.station_mode === 'Client' ? 2 : null, type: 'integer' },

      {
        oidKey: 'primaryServer1IP',
        value: primaryData.server_type === 'primary' ? primaryData.station_ip : primaryData.standby_server_ip && validateIPv4WithZero(primaryData.standby_server_ip) ? primaryData.standby_server_ip : null,
        type: 'ipaddress',
      },
      {
        oidKey: 'secondaryServer1IP',
        value: primaryData.server_type === 'primary' ? primaryData.standby_server_ip && validateIPv4WithZero(primaryData.standby_server_ip) ? primaryData.standby_server_ip : null : primaryData.station_ip,
        type: 'ipaddress',
      },
      { oidKey: 'saveConfiguration', value: 1, type: 'integer' },
    ];

    const secondarySetOperations = [
      {
        oidKey: 'stationSubnet',
        value: secondaryData.subnet && validateIPv4(secondaryData.subnet) ? secondaryData.subnet : null,
        type: 'ipaddress',
      },
      {
        oidKey: 'stationGateway',
        value: secondaryData.gateway && validateIPv4(secondaryData.gateway) ? secondaryData.gateway : null,
        type: 'ipaddress',
      },
      {
        oidKey: 'sntp_GNSS_Server1_IP',
        value: secondaryData.sntp_gns_server_ip1 && validateIPv4(secondaryData.sntp_gns_server_ip1) ? secondaryData.sntp_gns_server_ip1 : null,
        type: 'ipaddress',
      },
      {
        oidKey: 'snmpManagerIP',
        value: secondaryData.snmp_manager_ip && validateIPv4(secondaryData.snmp_manager_ip) ? secondaryData.snmp_manager_ip : null,
        type: 'ipaddress',
      },
      { oidKey: 'snmpCommunity', value: secondaryData.snmp_community, type: 'string' },
      { oidKey: 'stationPrimaryIP', value: secondaryData.station_ip, type: 'ipaddress' },
      { oidKey: 'serverType', value: secondaryData.server_type === 'primary' ? 1 : 2, type: 'integer' },
        { oidKey: 'stationType', value: secondaryData.station_mode === 'Server' ? 1 : secondaryData.station_mode === 'Client' ? 2 : null, type: 'integer' },

      {
        oidKey: 'primaryServer1IP',
        value: secondaryData.server_type === 'primary' ? secondaryData.station_ip : secondaryData.standby_server_ip && validateIPv4WithZero(secondaryData.standby_server_ip) ? secondaryData.standby_server_ip : null,
        type: 'ipaddress',
      },
      {
        oidKey: 'secondaryServer1IP',
        value: secondaryData.server_type === 'primary' ? secondaryData.standby_server_ip && validateIPv4WithZero(secondaryData.standby_server_ip) ? secondaryData.standby_server_ip : null : secondaryData.station_ip,
        type: 'ipaddress',
      },
      { oidKey: 'saveConfiguration', value: 1, type: 'integer' },
    ];

    try {

      const community = localCommunity;

      if (!primaryIp || !validateIPv4(primaryIp)) {
        setErrors(['Invalid or missing primary IP address.']);
        setHighlightedFields(['station_id']);
        setIsSaving(false);
        return;
      }
      if (!community) {
        setErrors(['Missing SNMP community string.']);
        setHighlightedFields(['snmp_community']);
        setIsSaving(false);
        return;
      }

      let primarySuccess = false;
      let secondarySuccess = true;

      // Attempt Primary SET
      try {
        const primaryResponse = await axios.post(
          `${API_BASE_URL}/api/snmp/set`,
          {
            ip: primaryIp,
            community,
            operations: primarySetOperations,
            deviceType: nodeData.type,
            category: 'station_info',
          },
          { withCredentials: true }
        );
        if (primaryResponse.data.error) {
          if (primaryResponse.data.error.includes('not reachable')) {
            setErrors([`Primary device at ${primaryIp} is not reachable. Please check connectivity.`]);
            setHighlightedFields(['station_id']);
          } else {
            setErrors([`Primary SNMP SET failed: ${primaryResponse.data.error}`]);
            setHighlightedFields(['station_id']);
          }
        } else if (primaryResponse.data.failedOids && primaryResponse.data.failedOids.length > 0) {
          primaryResponse.data.failedOids.forEach(({ oidKey, error }) => {
            if (error.includes('timed out')) {
              toast.warn(`Primary SNMP SET timed out for ${oidKey}. Device may be slow or unreachable.`);
            } else {
              toast.warn(`Primary SNMP SET failed for ${oidKey}: ${error}`);
            }
          });
        } else {
          primarySuccess = true;
        }
      } catch (error) {

        console.error('Primary SNMP SET error:', error);
        setErrors([`Primary SNMP SET failed: ${error.message}`]);
        setHighlightedFields(['station_id']);
      }

      // Attempt Secondary SET
      if (secondaryIp && validateIPv4(secondaryIp) && secondaryIp !== '0.0.0.0') {
        try {
          const secondaryResponse = await axios.post(
            `${API_BASE_URL}/api/snmp/set`,
            {
              ip: secondaryIp,
              community,
              operations: secondarySetOperations,
              deviceType: nodeData.type,
              category: 'station_info',
            },
            { withCredentials: true }
          );
          if (secondaryResponse.data.error) {
            if (secondaryResponse.data.error.includes('not reachable')) {
              setErrors((prev) => [...prev, `Secondary device at ${secondaryIp} is not reachable. Please check connectivity.`]);
              setHighlightedFields(['station_id']);
              secondarySuccess = false;
            } else {
              setErrors((prev) => [...prev, `Secondary SNMP SET failed: ${secondaryResponse.data.error}`]);
              setHighlightedFields(['station_id']);
              secondarySuccess = false;
            }
          } else if (secondaryResponse.data.failedOids && secondaryResponse.data.failedOids.length > 0) {
            secondarySuccess = false;
            secondaryResponse.data.failedOids.forEach(({ oidKey, error }) => {
              if (error.includes('timed out')) {
                toast.warn(`Secondary SNMP SET timed out for ${oidKey}. Device may be slow or unreachable.`);
              } else {
                toast.warn(`Secondary SNMP SET failed for ${oidKey}: ${error}`);
              }
            });
          }
        } catch (error) {
         
          console.error('Secondary SNMP SET error:', error);
          setErrors((prev) => [...prev, `Secondary SNMP SET failed: ${error.message}`]);
          setHighlightedFields(['station_id']);
          secondarySuccess = false;
        }
      } else if (secondaryIp && !validateIPv4(secondaryIp)) {
        toast.warn('Invalid secondary IP address; skipping secondary operations.');
        secondarySuccess = false;
      }

      // Update database
      if (primarySuccess || secondarySuccess) {
        let standby_id = '0';
        if (primaryData.standby_server_ip && validateIPv4WithZero(primaryData.standby_server_ip) && primaryData.standby_server_ip !== '0.0.0.0') {
          const id = extractIdFromIp(primaryData.standby_server_ip);
          standby_id = id || '0';
        }

        const updateData = {
          name: primaryData.station_name.trim(),
          station_name: primaryData.station_name.trim(),
          station_primary_id: primaryData.station_id,
          division_name: primaryData.division_name,
          station_mode: primaryData.station_mode,
          primary_ip: primaryData.station_ip,
          secondary_ip: secondaryData.station_ip,
          subnet: primaryData.subnet && validateIPv4(primaryData.subnet) ? primaryData.subnet : '0.0.0.0',
          gateway: primaryData.gateway && validateIPv4(primaryData.gateway) ? primaryData.gateway : '0.0.0.0',
          sntp_gns_server_ip1: primaryData.sntp_gns_server_ip1 && validateIPv4(primaryData.sntp_gns_server_ip1) ? primaryData.sntp_gns_server_ip1 : '0.0.0.0',
          snmp_manager_ip: primaryData.snmp_manager_ip && validateIPv4(primaryData.snmp_manager_ip) ? primaryData.snmp_manager_ip : '0.0.0.0',
          community: primaryData.snmp_community,
          server_type: primaryData.server_type,
          standby_ip: primaryData.standby_server_ip && validateIPv4WithZero(primaryData.standby_server_ip) ? primaryData.standby_server_ip : '0.0.0.0',
          standby_id: standby_id,
        };

        await axios.patch(
          `${API_BASE_URL}/api/hierarchical-data/${nodeData.id}`,
          updateData,
          { headers: { 'Content-Type': 'application/json' }, withCredentials: true }
        );

        setNodeData((prev) => ({
          ...prev,
          name: primaryData.station_name.trim(),
          primary: { ...primaryData, station_name: primaryData.station_name.trim() },
          secondary: { ...secondaryData, station_name: secondaryData.station_name.trim() },
        }));

        toast.success('Node attributes updated successfully.');
        closeModal();
      } else {
        setErrors((prev) => [...prev, 'Failed to update node attributes due to SNMP SET errors.']);
        setHighlightedFields(['station_id']);
      }
    } catch (error) {
      console.error('Error updating node attributes:', error);
      const errorMessage = error.response?.data?.error || error.response?.data?.message || error.message;
      if (errorMessage.includes('timed out')) {
        setErrors((prev) => [...prev, 'Failed to update node attributes: Device request timed out. Please check device connectivity.']);
        setHighlightedFields(['station_id']);
      } else if (errorMessage.includes('not reachable')) {
        setErrors((prev) => [...prev, 'Failed to update node attributes: Device is not reachable. Please check network.']);
        setHighlightedFields(['station_id']);
      } else if (error.response?.status === 409) {
        if (errorMessage.includes('name already exists')) {
          setErrors((prev) => [...prev, 'Station Name must be unique.']);
          setHighlightedFields(['station_name']);
        } else if (errorMessage.includes('Station Primary ID')) {
          setErrors((prev) => [...prev, 'Station Primary ID must be unique.']);
          setHighlightedFields(['station_id']);
        } else if (errorMessage.includes('IP already exists')) {
          setErrors((prev) => [...prev, 'Station IP must be unique.']);
          setHighlightedFields(['station_id']);
        } else {
          setErrors((prev) => [...prev, errorMessage || 'Duplicate data detected.']);
          setHighlightedFields(['station_name']);
        }
      }else {
        setErrors((prev) => [...prev, `Failed to update node attributes: ${errorMessage}`]);
        setHighlightedFields(['station_id']);
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Dynamic label for Standby Server IP
  const getStandbyLabel = (serverType) =>
    serverType === 'primary' ? 'Standby Server IP' : serverType === 'standby_secondary' ? 'Primary Server IP' : 'Standby Server IP';

  if (!showModal || !nodeData) return null;

  return (
  <Draggable handle=".modal-header" cancel=".modal-body, .no-drag" bounds="body" nodeRef={modalRef}>
    <div ref={modalRef} className="fixed bg-white shadow-sm w-full max-w-[640px] border border-gray-200 rounded-md z-100" style={{ left: '50%', top: '100px', transform: 'translateX(-50%)' }}>
      <div className="modal-header flex justify-between items-center bg-white px-3 py-2 border-b border-blue-200 cursor-move">
        <h1 className="text-lg font-semibold text-gray-900">
         Edit Node Attributes: {primaryData.station_name || nodeData.name || 'Field Unit Server'}
        </h1>
        <div className="flex items-center gap-1 no-drag">
          <button
            onClick={handleRefresh}
            className={`p-1.5 rounded-sm bg-green-600 hover:bg-green-700 hover:shadow-sm transition-colors cursor-pointer ${isRefreshing ? 'opacity-50 cursor-not-allowed' : ''}`}
              disabled={isRefreshing || pingStatus.primary.isChecking || pingStatus.secondary.isChecking}
            aria-label="Refresh node attributes"
            title="Refresh node attributes"
          >
            <RefreshCw size={14} className="text-white" />
          </button>
          <button
            onClick={closeModal}
            className="p-1.5 rounded-sm bg-red-600 hover:bg-red-700 hover:shadow-sm transition-colors cursor-pointer"
            aria-label="Close modal"
            title="Close modal"
          >
            <X size={14} className="text-white" />
          </button>
        </div>
      </div>
      {errors.length > 0 && (
        <div
          className={`sticky top-0 z-20 bg-red-50 border-b border-red-200 px-2 py-1.5 shadow-sm ${
            errors.length > 3 ? 'max-h-[60px] overflow-y-auto' : ''
          }`}
          aria-live="polite"
        >
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              {errors.map((error, index) => (
                <p key={index} id={`error-${index}`} className="text-red-500 text-xs font-medium flex items-center">
                  <AlertCircle size={12} className="mr-1" />
                  {error}
                </p>
              ))}
            </div>
            <button
              onClick={dismissError}
              className="text-xs text-red-600 hover:text-red-800 font-medium cursor-pointer ml-3"
              aria-label="Dismiss errors"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
      <div className="modal-body p-4 grid grid-cols-2 gap-4">
        {isLoading || isRefreshing ? (
          <div className="col-span-2 flex items-center justify-center h-32">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
          </div>
        ) : (
          <>
            {/* Primary Section */}
            <div className="primary-section bg-blue-50 shadow-sm rounded-md p-3">
              <h2 className="text-sm font-semibold text-center mb-2 text-gray-700">PRIMARY</h2>
              <div className="space-y-1">
                <div className="flex items-center">
                  <label className="w-2/5 text-xs font-semibold text-right pr-1" htmlFor="station_name">
                    Station Name:
                  </label>
                  <div className="w-3/5">
                    <input
                      type="text"
                      name="station_name"
                      id="station_name"
                      aria-describedby={highlightedFields.includes('station_name') ? 'error-station_name' : undefined}
                      className={`w-full border p-0.5 rounded-md text-xs bg-white hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 truncate ${highlightedFields.includes('station_name') ? 'border-red-500' : 'border-gray-200'}`}
                      value={primaryData.station_name || ''}
                      onChange={handleStationNameChange}
                      ref={stationNameRef}
                    />
                  </div>
                </div>
                <div className="flex items-center">
                  <label className="w-2/5 text-xs font-semibold text-right pr-1" htmlFor="division_name">
                    Division Name:
                  </label>
                  <div className="w-3/5">
                    <input
                      type="text"
                      name="division_name"
                      id="division_name"
                      aria-describedby={highlightedFields.includes('division_name') ? 'error-division_name' : undefined}
                      className={`w-full border p-0.5 rounded-md text-xs bg-white hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 truncate ${highlightedFields.includes('division_name') ? 'border-red-500' : 'border-gray-200'}`}
                      value={primaryData.division_name || ''}
                      onChange={handleDivisionNameChange}
                      ref={divisionNameRef}
                    />
                  </div>
                </div>
                <div className="flex items-center">
                  <label className="w-2/5 text-xs font-semibold text-right pr-1" htmlFor="station_mode">
                    Station Mode:
                  </label>
                  <div className="w-3/5">
                    <select
                      name="station_mode"
                      id="station_mode"
                      aria-describedby={highlightedFields.includes('station_mode') ? 'error-station_mode' : undefined}
                      className={`w-full border p-0.5 rounded-md text-xs bg-white hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 ${highlightedFields.includes('station_mode') ? 'border-red-500' : 'border-gray-200'}`}
                      value={primaryData.station_mode || ''}
                      onChange={handleStationModeChange}
                      ref={stationModeRef}
                    >
                      <option value="">Select Mode</option>
                      <option value="Server">Server</option>
                      <option value="Client">Client</option>
                    </select>
                  </div>
                </div>
                <div className="flex items-center">
                  <label className="w-2/5 text-xs font-semibold text-right pr-1" htmlFor="station_id">
                    Station ID:
                  </label>
                  <div className="w-3/5">
                    <input
                      type="text"
                      name="station_id"
                      id="station_id"
                      aria-describedby={highlightedFields.includes('station_id') ? 'error-station_id' : undefined}
                      className={`w-full border p-0.5 rounded-md text-xs bg-white hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 truncate ${highlightedFields.includes('station_id') ? 'border-red-500' : 'border-gray-200'}`}
                      value={primaryData.station_id || ''}
                      onChange={handleStationIdChange}
                      ref={stationIdRef}
                    />
                  </div>
                </div>
                <div className="flex items-center">
                  <label className="w-2/5 text-xs font-semibold text-right pr-1" htmlFor="station_ip">
                    Station IP:
                  </label>
                  <div className="w-3/5">
                    <input
                      type="text"
                      name="station_ip"
                      id="station_ip"
                      aria-describedby={highlightedFields.includes('station_id') ? 'error-station_ip' : undefined}
                      className={`w-full border p-0.5 rounded-md text-xs bg-gray-100 text-gray-900 hover:border-gray-400 focus:outline-none focus:ring-2 cursor-not-allowed focus:ring-blue-500 truncate ${highlightedFields.includes('station_id') ? 'border-red-500' : 'border-gray-200'}`}
                      value={primaryData.station_ip || ''}
                      onChange={handleStationIpChange}
                      readOnly
                      ref={stationIpRef}
                    />
                  </div>
                </div>
                <div className="flex items-center">
                  <label className="w-2/5 text-xs font-semibold text-right pr-1" htmlFor="subnet">
                    Subnet:
                  </label>
                  <div className="w-3/5">
                    <input
                      type="text"
                      name="subnet"
                      id="subnet"
                      aria-describedby={highlightedFields.includes('subnet') ? 'error-subnet' : undefined}
                      className={`w-full border p-0.5 rounded-md text-xs bg-white hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 truncate ${highlightedFields.includes('subnet') ? 'border-red-500' : 'border-gray-200'}`}
                      value={primaryData.subnet || ''}
                      onChange={handleSubnetChange}
                      ref={subnetRef}
                    />
                  </div>
                </div>
                <div className="flex items-center">
                  <label className="w-2/5 text-xs font-semibold text-right pr-1" htmlFor="gateway">
                    Gateway:
                  </label>
                  <div className="w-3/5">
                    <input
                      type="text"
                      name="gateway"
                      id="gateway"
                      aria-describedby={highlightedFields.includes('gateway') ? 'error-gateway' : undefined}
                      className={`w-full border p-0.5 rounded-md text-xs bg-white hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 truncate ${highlightedFields.includes('gateway') ? 'border-red-500' : 'border-gray-200'}`}
                      value={primaryData.gateway || ''}
                      onChange={handleGatewayChange}
                      ref={gatewayRef}
                    />
                  </div>
                </div>
                <div className="flex items-center">
                  <label className="w-2/5 text-xs font-semibold text-right pr-1" htmlFor="sntp_gns_server_ip1">
                    SNTP GNSS IP:
                  </label>
                  <div className="w-3/5">
                    <input
                      type="text"
                      name="sntp_gns_server_ip1"
                      id="sntp_gns_server_ip1"
                      aria-describedby={highlightedFields.includes('sntp_gns_server_ip1') ? 'error-sntp_gns_server_ip1' : undefined}
                      className={`w-full border p-0.5 rounded-md text-xs bg-white hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 truncate ${highlightedFields.includes('sntp_gns_server_ip1') ? 'border-red-500' : 'border-gray-200'}`}
                      value={primaryData.sntp_gns_server_ip1 || ''}
                      onChange={handleSntpGnsServerIp1Change}
                      ref={sntpGnsServerIp1Ref}
                    />
                  </div>
                </div>
                <div className="flex items-center">
                  <label className="w-2/5 text-xs font-semibold text-right pr-1" htmlFor="snmp_manager_ip">
                    Manager IP:
                  </label>
                  <div className="w-3/5">
                    <input
                      type="text"
                      name="snmp_manager_ip"
                      id="snmp_manager_ip"
                      aria-describedby={highlightedFields.includes('snmp_manager_ip') ? 'error-snmp_manager_ip' : undefined}
                      className={`w-full border p-0.5 rounded-md text-xs bg-white hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 truncate ${highlightedFields.includes('snmp_manager_ip') ? 'border-red-500' : 'border-gray-200'}`}
                      value={primaryData.snmp_manager_ip || ''}
                      onChange={handleSnmpManagerIpChange}
                      ref={snmpManagerIpRef}
                    />
                  </div>
                </div>
                <div className="flex items-center">
                  <label className="w-2/5 text-xs font-semibold text-right pr-1" htmlFor="snmp_community">
                    Community:
                  </label>
                  <div className="w-3/5">
                    <input
                      type="text"
                      name="snmp_community"
                      id="snmp_community"
                      aria-describedby={highlightedFields.includes('snmp_community') ? 'error-snmp_community' : undefined}
                      className={`w-full border p-0.5 rounded-md text-xs bg-white hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 truncate ${highlightedFields.includes('snmp_community') ? 'border-red-500' : 'border-gray-200'}`}
                      value={primaryData.snmp_community || ''}
                      onChange={handleSnmpCommunityChange}
                      ref={snmpCommunityRef}
                    />
                  </div>
                </div>
                <div className="flex items-center">
                  <label className="w-2/5 text-xs font-semibold text-right pr-1" htmlFor="server_type">
                    Server Type:
                  </label>
                  <div className="w-3/5">
                    <select
                      name="server_type"
                      id="server_type"
                      aria-describedby={highlightedFields.includes('server_type') ? 'error-server_type' : undefined}
                      className={`w-full border p-0.5 rounded-md text-xs bg-white hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 ${highlightedFields.includes('server_type') ? 'border-red-500' : 'border-gray-200'}`}
                      value={primaryData.server_type || ''}
                      onChange={handleServerTypeChange}
                      ref={serverTypeRef}
                    >
                      <option value="">Select Type</option>
                      <option value="primary">Primary</option>
                      <option value="standby_secondary">Standby Server</option>
                    </select>
                  </div>
                </div>
                <div className="flex items-center">
                  <label className="w-2/5 text-xs font-semibold text-right pr-1" htmlFor="standby_server_ip">
                    {getStandbyLabel(primaryData.server_type)}:
                  </label>
                  <div className="w-3/5">
                    <input
                      type="text"
                      name="standby_server_ip"
                      id="standby_server_ip"
                      aria-describedby={highlightedFields.includes('standby_server_ip') ? 'error-standby_server_ip' : undefined}
                      className={`w-full border p-0.5 rounded-md text-xs bg-white hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 truncate ${highlightedFields.includes('standby_server_ip') ? 'border-red-500' : 'border-gray-200'}`}
                      value={primaryData.standby_server_ip || ''}
                      onChange={handleStandbyServerIpChange}
                      ref={standbyServerIpRef}
                    />
                  </div>
                </div>
              </div>
            </div>
            {/* Secondary Section */}
            <div className="secondary-section bg-green-50 shadow-sm rounded-md p-3 cursor-not-allowed">
              <h2 className="text-sm font-semibold text-center mb-2 text-gray-700">SECONDARY</h2>
              <div className="space-y-1">
                {[
                  { label: 'Station Name', key: 'station_name' },
                  { label: 'Division Name', key: 'division_name' },
                  { label: 'Station Mode', key: 'station_mode', type: 'select' },
                  { label: 'Station ID', key: 'station_id' },
                  { label: 'Station IP', key: 'station_ip' },
                  { label: 'Subnet', key: 'subnet' },
                  { label: 'Gateway', key: 'gateway' },
                  { label: 'SNTP GNSS IP', key: 'sntp_gns_server_ip1' },
                  { label: 'Manager IP', key: 'snmp_manager_ip' },
                  { label: 'Community', key: 'snmp_community' },
                  { label: 'Server Type', key: 'server_type', type: 'select' },
                  { label: getStandbyLabel(secondaryData.server_type), key: 'standby_server_ip' },
                ].map(({ label, key, type }) => (
                  <div key={key} className="flex items-center">
                    <label className="w-2/5 text-xs font-semibold text-right pr-1 cursor-not-allowed" htmlFor={`secondary-${key}`}>
                      {label}:
                    </label>
                    {type === 'select' ? (
                      key === 'station_mode' ? (
                        <select
                          id={`secondary-${key}`}
                          className={`w-3/5   cursor-not-allowed border p-0.5 rounded-md text-xs bg-gray-100 text-gray-900 disabled:bg-gray-100 disabled:text-gray-900 ${highlightedFields.includes(key) ? 'border-red-500' : 'border-gray-200'}`}
                          value={secondaryData[key] || ''}
                          disabled
                          title="Secondary fields are read-only and mirror primary settings"
                        >
                          <option value="">Select Mode</option>
                          <option value="Server">Server</option>
                          <option value="Client">Client</option>
                        </select>
                      ) : (
                        <select
                          id={`secondary-${key}`}
                          className={`w-3/5 border p-0.5  cursor-not-allowed rounded-md text-xs bg-gray-100 text-gray-900 disabled:bg-gray-100 disabled:text-gray-900 ${highlightedFields.includes(key) ? 'border-red-500' : 'border-gray-200'}`}
                          value={secondaryData[key] || ''}
                          disabled
                          title="Secondary fields are read-only and mirror primary settings"
                        >
                          <option value="">Select Type</option>
                          <option value="primary">Primary</option>
                          <option value="standby_secondary">Standby Server</option>
                        </select>
                      )
                    ) : (
                      <span
                        id={`secondary-${key}`}
                        className={`w-3/5 block p-0.5 rounded-md text-xs bg-gray-100 text-gray-900 truncate ${highlightedFields.includes(key) ? 'border border-red-500' : 'border border-gray-200'}`}
                        title="Secondary fields are read-only and mirror primary settings"
                      >
                        {secondaryData[key] || 'N/A'}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
      <div className="flex justify-end px-4 pb-3 space-x-2">
        <button
          onClick={handleSave}
            className={`px-3 py-1 rounded-md text-xs font-medium ${isSaving || pingStatus.primary.isChecking || pingStatus.secondary.isChecking ? 'bg-gray-400 text-gray-600 cursor-not-allowed' : 'bg-green-500 text-white hover:shadow-sm cursor-pointer'}`}
            disabled={isSaving || pingStatus.primary.isChecking || pingStatus.secondary.isChecking}
        >
          {isSaving ? 'Saving...' : 'Update'}
        </button>
        <button
          onClick={closeModal}
          className="bg-red-500 text-white px-3 py-1 rounded-md text-xs font-medium hover:shadow-sm cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </div>
  </Draggable>
  );
};

export default EditNodeAttributesFUServer;