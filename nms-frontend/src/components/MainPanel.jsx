import React, { useState, useCallback, useRef, useEffect } from 'react';
import ReactFlow, {
  Controls,
  applyNodeChanges,
  applyEdgeChanges,
  addEdge,
  Background,
} from 'reactflow';
import 'reactflow/dist/style.css';
import axios from 'axios';
import { toast } from 'react-toastify';
import io from 'socket.io-client';
//import ImageNode from './ImageNode';
import EditNodeModal from './EditNodeModal';
import CreateDeviceModal from './CreateDeviceModal';
import ViewPropertiesSidebar from './ViewPropertiesSidebar';
import { API_BASE_URL } from '../config';
import ToolsSidebar from './ToolsSidebar';
import TL5080 from './TL5080';
import FnmuxCentralUnit from './FnmuxCentralUnit';
import FnmuxFieldUnitServer from './FnmuxFieldUnitServer';
import FnmuxFieldUnitClient from './FnmuxFieldUnitClient';
import { Menu, Item, Submenu, useContextMenu } from 'react-contexify';

import NodeIcon5022 from './NodeIcon5022';
import NodeIcon5040 from './NodeIcon5040';
import NodeIcon5080 from './NodeIcon5080';
import NodeIconTansyLite from './NodeIconTansyLite';
import NodeIconGeneric from './NodeIconGeneric';

import Lanconfig from './Lanconfig';
import Rstpconfig_5022 from './Rstpconfig_5022';
import Datetimeconfig from './Datetimeconfig';


import 'react-contexify/dist/ReactContexify.css';
import {

  openRstpConfig5022,
  openRstpConfig5040,
  openRstpConfig5080,

  openDatetimeConfig5022,
  openDatetimeConfig5040,
  openDatetimeConfig5080,

  openEthernetStatus5022,
  openEthernetStatus5040,
  openEthernetStatus5080,
  openTansyLiteE1PortStatus,
  openTansyLiteSwitchPortConfiguration,
  openTansyLiteSwitchRstpConfiguration,
  openTansyLiteSwitchVlanConfiguration,
  openTansyLiteSwitchQosConfiguration,
  openTansyLiteE1PortConfiguration,
  openTansyLiteSlotConfiguration,
  openTansyLiteOpticalInterfaceConfiguration,
  openTansyLiteClockConfiguration,
  openTansyLiteTimeSlotMapping,
  openTansyLiteRtcConfiguration,
  openTansyLiteRstpStatus,
  openTansyLiteEthernetSwitchStatus,
  openTansyLiteEthernetCounters,
  openTansyLiteArpTable,
  openTansyLiteE1PortTimeSlotMapping,
  openTansyLiteSlotStatus,
  openTansyLiteOpticalLogicalEthPortStatus,
  openTansyLiteLog,

  openEthoptcounterStatus5022,
  openEthoptcounterStatus5040,
  openEthoptcounterStatus5080,

  openRstpStatus5022,
  openRstpStatus5040,
  openRstpStatus5080,

  openPortMapping,

  openLedStatus5022,
 // openClientConfigPopup,
//  openRastaStatusWindow,
  //openEthernetStatusPopup,
  // openViewMappedConfigWindow,
  // openViewMappedConfigWindowCU,
 // openIOMappingStatus,
 //  openIOMappingStatusCU,
  openAspectStatusFU,
  openAspectStatusCU,  
  openSlotInformationWindow,
//  openConfigMappingFU,
//  openConfigMappingCU,
    openSlotInfoCU,
    openTansyFrontPanel,

    


} from '../utils/windowUtils';
import EditNodeAttributesFUServer from './EditNodeAttributesFUServer';

import EditNodeAttributes from './EditNodeAttributes';

import PortNaming from './PortNaming';

import NodeMaintenanceActions from './NodeMaintenanceActions';
// import { Trash2, RefreshCw } from 'react-feather';
import Draggable from 'react-draggable';
// import { Edit, Info, Save,  Settings } from 'react-feather';
import {
  Edit,
  Trash2,
  Save,
  RefreshCw,
  Settings,
  Map,
  Layers,
  Cpu,
  Activity,
  Wifi,
  Info,
  Terminal,
  WifiOff,
  PlusCircle,
  HardDrive
} from 'react-feather';

const nodeTypes = {
  //imageNode: ImageNode,
  TL5080: TL5080,
  NodeIcon5022: NodeIcon5022,
  NodeIcon5040: NodeIcon5040,
  NodeIcon5080: NodeIcon5080,
  NodeIconTansyLite: NodeIconTansyLite,
  NodeIconGeneric: NodeIconGeneric,
  FnmuxCentralUnit: FnmuxCentralUnit,
  FnmuxFieldUnitServer: FnmuxFieldUnitServer,
  FnmuxFieldUnitClient: FnmuxFieldUnitClient,
};

const NODE_CONTEXT_MENU_ID = 'nodeContextMenu';
const PANE_CONTEXT_MENU_ID = 'paneContextMenu';

// Define new menu IDs

const CENTRAL_UNIT_CONTEXT_MENU_ID = 'centralUnitContextMenu';
const FIELD_UNIT_SERVER_CONTEXT_MENU_ID = 'fieldUnitServerContextMenu';
const FIELD_UNIT_CLIENT_CONTEXT_MENU_ID = 'fieldUnitClientContextMenu';

const lan_5022_CONTEXT_MENU_ID ="lan5022ContextMenu";
const lan_5040_CONTEXT_MENU_ID ="lan5040ContextMenu";
const lan_5080_CONTEXT_MENU_ID ="lan5080ContextMenu";
const tansy_lite_CONTEXT_MENU_ID = 'tansyLiteContextMenu';

function getContextMenuIdForNode(nodeData) {
  const deviceType = nodeData?.device_type ?? '';
  const deviceModel = nodeData?.device_model ?? '';

  if (deviceType === 'Lan Extender') {
    if (deviceModel === '5022') return lan_5022_CONTEXT_MENU_ID;
    if (deviceModel === '5040') return lan_5040_CONTEXT_MENU_ID;
    if (deviceModel === '5080') return lan_5080_CONTEXT_MENU_ID;
  }

  if (deviceType === 'Tansy' && deviceModel === 'Tansy Lite') {
    return tansy_lite_CONTEXT_MENU_ID;
  }

  // Fallback to a generic menu id (defined in this file)
  return NODE_CONTEXT_MENU_ID;
}

function getReactFlowNodeType(deviceType, deviceModel) {
  if (deviceType === 'Lan Extender') {
    if (deviceModel === '5022') return 'NodeIcon5022';
    if (deviceModel === '5040') return 'NodeIcon5040';
    if (deviceModel === '5080') return 'NodeIcon5080';
  }

  if (deviceType === 'Tansy' && deviceModel === 'Tansy Lite') {
    return 'NodeIconTansyLite';
  }

  return 'NodeIconGeneric';
}


const MainPanel = React.forwardRef(({ userName, privilegeLevel, selectedLocationId, selectedLocationType }, ref) => {
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [allNodes, setAllNodes] = useState([]);
  const [editingNodes, setEditingNodes] = useState([]); // For EditNodeModal
  const [fuServerNodes, setFUServerNodes] = useState([]); // For EditNodeAttributesFUServer
  const [attributesNodes, setAttributesNodes] = useState([]); 
  const [datetimeNodes, setDateTimeNodes] = useState([]); 
  //const [dateTimeAttributesNodes, setDateTimeAttributesNodes] = useState([]); 
  
  const [cuNodes, setCUNodes] = useState([]); // For EditNodeAttributesCUServer
  const [fuClientNodes, setFUClientNodes] = useState([]); // For EditNodeAttributesFUClient
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [rstpconfig5022, setRstpconfig5022] = useState([]);  //useState(false);
    const [lanconfig, setLanconfig] = useState([]);  //useState(false);
   const [portNamingNodes, setPortNamingNodes] = useState([]);
  //const [datetimeconfig, setDatetimeconfig] = useState(false);
        

  const [selectedNode, setSelectedNode] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [reactFlowInstance, setReactFlowInstance] = useState(null);
  const [highlightedNodeId, setHighlightedNodeId] = useState(null);
  const [isToolsSidebarOpen, setIsToolsSidebarOpen] = useState(false);
  const [activeTool, setActiveTool] = useState(null);
  const [selectedNodeIp, setSelectedNodeIp] = useState(null);
  const [openEthernetModals, setOpenEthernetModals] = useState({});
  const [preselectedDeviceType, setPreselectedDeviceType] = useState('');
  const [openWindows, setOpenWindows] = useState({});
  const [contextNodeData, setContextNodeData] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteNodeData, setDeleteNodeData] = useState(null);
  const [userPassword, setUserPassword] = useState('');
  const [isDeleteConfirmed, setIsDeleteConfirmed] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const editNodeModalRefs = useRef({}); // Refs for EditNodeModal
  const fuServerModalRefs = useRef({}); // Refs for EditNodeAttributesFUServer

  const attributesNodesModalRefs = useRef({}); // Refs for EditNodeAttributesFUServer
  const datetimeNodesModalRefs = useRef({});
  const rstpconfigModalRefs = useRef({}); 
  const lanconfigsModalRefs = useRef({}); 

  const cuModalRefs = useRef({}); // Refs for EditNodeAttributesCUServer
  const fuClientModalRefs = useRef({}); // Refs for EditNodeAttributesFUClient
  const createDeviceModalRef = useRef(null);
  const mainPanelRef = useRef(null);
  const contextMenuPositionRef = useRef({ x: 0, y: 0 });
  const isInitialRender = useRef(true);
  const portStatusByNodeRef = useRef(new globalThis.Map());
  const passwordInputRef = useRef(null);
  const deleteModalRef =useRef(null);
  const MIN_WIDTH = 3000;
  const MIN_HEIGHT = 600;

  const [extent, setExtent] = useState([[0, 0], [MIN_WIDTH, MIN_HEIGHT]]);
  const [socket, setSocket] = useState(null);

  const { show: showNodeContextMenu } = useContextMenu({ id: NODE_CONTEXT_MENU_ID });
  const { show: showPaneContextMenu } = useContextMenu({ id: PANE_CONTEXT_MENU_ID });

 const fetchNodesFromDatabase = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/hierarchical-data`, {
        headers: { 'Content-Type': 'application/json' },
        withCredentials: true,
      });
      const fetchedNodes = response.data.map((node) => {
        const standbyNode = response.data.find(
          (otherNode) =>
            otherNode.primary_ip === node.standby_ip &&
            String(otherNode.id) !== String(node.id)
        );
        return {
          id: String(node.id),
          position: { x: node.x_coordinate, y: node.y_coordinate },
          data: {
            ...node,
            portStatus: portStatusByNodeRef.current.get(String(node.id)) || {},
            community: node.community || 'public',
            model: node.device_model || '',
            type: node.device_type || '',
            ip_address: node.ip_address || '',
           // secondary_ip: node.secondary_ip || '',
            isHighlighted: false,
            //standby_station_primary_id: standbyNode ? standbyNode.station_primary_id : null,
            //standby_node_name: standbyNode ? standbyNode.name : null,
           // mapped: node.mapped,

          },
          type: getReactFlowNodeType(node.device_type, node.device_model),
        };
      });
      setAllNodes(fetchedNodes);
      if (!selectedLocationId) {
        setNodes(fetchedNodes);
      }
    } catch (error) {
      console.error('Error fetching nodes:', error);
      // toast.error('Failed to fetch nodes from database.');
    }
  };

  useEffect(() => {
    fetchNodesFromDatabase();
  }, []);


  const closeEditModal = useCallback((nodeId) => {
    setEditingNodes((prev) => prev.filter((node) => node.id !== nodeId));
    editNodeModalRefs.current[nodeId] = null;
  }, []);

  const closeNodeModal = useCallback((nodeId) => {
    setAttributesNodes((prev) => prev.filter((node) => node.id !== nodeId));
    attributesNodesModalRefs.current[nodeId] = null;
  }, []);


  const closeDateNodeModal = useCallback((nodeId) => {
    setDateTimeNodes((prev) => prev.filter((node) => node.id !== nodeId));
    datetimeNodesModalRefs.current[nodeId] = null;
  }, []);


   const closeLanModal = useCallback((nodeId) => {
    setLanconfig((prev) => prev.filter((node) => node.id !== nodeId));
    lanconfigsModalRefs.current[nodeId] = null;
  }, []);


  
    const closeNoderstpModal = useCallback((nodeId) => {
    setRstpconfig5022((prev) => prev.filter((node) => node.id !== nodeId));
    rstpconfigModalRefs.current[nodeId] = null;
  }, []);

  const checkPingStatus = useCallback(
    (ip) => {
      return new Promise((resolve) => {
        if (!socket) {
          console.error('Socket connection not available.');
          resolve(false);
          return;
        }
        if (!ip) {
          resolve(false);
          return;
        }
        const timeout = setTimeout(() => {
          console.error(`Ping timeout for node at ${ip}.`);
          socket.off('icmpPingUpdate');
          resolve(false);
        }, 5000);
        socket.emit('startIcmpPing', { ipAddress: ip, count: 1 });
        socket.on('icmpPingUpdate', (data) => {
          if (data.ip === ip) {
            clearTimeout(timeout);
            socket.off('icmpPingUpdate');
            if (data.status === 'Alive') {
              resolve(true);
            } else {
              toast.error(`Node at ${ip} is unreachable.`);
              resolve(false);
            }
          }
        });
        socket.on('icmpPingComplete', () => {
          clearTimeout(timeout);
          socket.off('icmpPingUpdate');
        });
      });
    },
    [socket]
  );

   const onEditNodeAttributes_5022 = useCallback(
    async ({ props }) => {

    if(privilegeLevel == "LP") {
      toast.warn('Requires High privileges to perform this action. Contact Admin.');
    return;
    }
    const { nodeId, nodeData } = props;
    const attributesData = {
      id: nodeId,
      type: nodeData.device_type,
      name: nodeData.name || nodeData.station_name || 'Unknown Node', // Ensure name is set

       //station_ip: ip_address,
         community: nodeData.community || 'public',
         ip_address: nodeData.ip_address, 
         model: nodeData.model, 
         division_name: nodeData.division_name, 
      //     mapped: nodeData.mapped,

    };
    setAttributesNodes((prev) => {
        if (prev.some((node) => node.id === nodeId)) {
          toast.info('This node is already being edited.');
          return prev;
        }
        return [...prev, { ...attributesData }];
      });

      // console.log(nodeData.device_model);

  },
  [checkPingStatus]
);



const onOpenRstpConfig5022 = useCallback(
  async ({ props }) => {
    const { nodeId, nodeData } = props;
    if(privilegeLevel == "LP") {
      toast.warn('Requires High privileges to perform this action. Contact Admin.');
    return;
    }
   
    // console.log(nodeData);
 
    const attributesData = {
      id: nodeId,
      type: nodeData.device_type,
      name: nodeData.name || nodeData.station_name || 'Unknown Node', // Ensure name is set
       //station_ip: ip_address,
         community: nodeData.community || 'public',
         ip_address: nodeData.ip_address, 
         model: nodeData.model, 
         division_name: nodeData.division_name, 
   
    };

      setRstpconfig5022((prev) => {
        if (prev.some((node) => node.id === nodeId)) {
          toast.info('This node is already being edited.');
          return prev;
        }
        return [...prev, { ...attributesData }];
      });

    // setRstpconfig5022({ id: nodeId, data: nodeData });
    // setRstpconfig5022(true);
  },
  [checkPingStatus]
);


//setLanconfig
const onOpenLanConfig5022 = useCallback(
  async ({ props }) => {
    const { nodeId, nodeData } = props;
    if(privilegeLevel == "LP") {
      toast.warn('Requires High privileges to perform this action. Contact Admin.');
    return;
    }
   
    // console.log(nodeData);
 
    const attributesData = {
      id: nodeId,
      type: nodeData.device_type,
      name: nodeData.name || nodeData.station_name || 'Unknown Node', // Ensure name is set
       //station_ip: ip_address,
         community: nodeData.community || 'public',
         ip_address: nodeData.ip_address, 
         model: nodeData.model, 
         division_name: nodeData.division_name,    
    };

      setLanconfig((prev) => {
        if (prev.some((node) => node.id === nodeId)) {
          toast.info('This node is already being edited.');
          return prev;
        }
        return [...prev, { ...attributesData }];
      });

  },
  [checkPingStatus]
);

const onOpenPortNaming = useCallback(({ props }) => {
  const { nodeId, nodeData } = props;

  const model = String(nodeData.device_model || nodeData.model || "");

  const portCount = model === "5080" ? 8 : 4;

  setPortNamingNodes((prev) => {
    if (prev.some((node) => node.id === nodeId)) {
      return prev;
    }

    return [
      ...prev,
      {
        id: nodeId,
        model,
        name: nodeData.name || nodeData.station_name || "Unknown Node",
        ip_address: nodeData.ip_address || nodeData.primary_ip || "",
        portCount,
      },
    ];
  });
}, []);
const onOpenDatetimeConfig = useCallback(
  async ({ props }) => {
    const { nodeId, nodeData } = props;

  //  console.log(".................");

  // console.log(nodeData);
  //  console.log(".................");
    // Optional: ping check before opening
    // const primaryIp = nodeData.primary_ip;
    // if (primaryIp) {
    //   const isReachable = await checkPingStatus(primaryIp);
    //   if (!isReachable) {
    //     return;
    //   }
    // }

    const attributesData = {
      id: nodeId,
      type: nodeData.device_type,
      name: nodeData.name || nodeData.station_name || 'Unknown Node', // Ensure name is set
         community: nodeData.community || 'public',
         ip_address: nodeData.ip_address, 
         model: nodeData.model, 
         division_name: nodeData.division_name,
    };


    setDateTimeNodes((prev) => {
        if (prev.some((node) => node.id === nodeId)) {
          toast.info('This node is already being edited.');
          return prev;
        }
        return [...prev, { ...attributesData }];
      });


    // setDatetimeconfig({ id: nodeId, data: nodeData });
    // setDatetimeconfig(true);
  },
  [checkPingStatus]
);


 const onOpenEthernetStatus5022 = useCallback(
  async ({ props }) => {
    const { nodeId, nodeData } = props;

     const Ip = nodeData.ip_address;

    // const secondaryIp = nodeData.secondary_ip;

    // if (!primaryIp || primaryIp === '0.0.0.0') {
    //   toast.error('Primary IP is missing or invalid for this node.');
    //   return;
    // }

    // const isPrimaryReachable = await checkPingStatus(primaryIp);
    // if (!isPrimaryReachable) {
    //   toast.error(`Device unreachable at Primary IP: ${primaryIp}`);
    //   // return;
    // }

    // if (secondaryIp && secondaryIp !== '0.0.0.0') {
    //   const isSecondaryReachable = await checkPingStatus(secondaryIp);
    //   if (!isSecondaryReachable) {
    //     toast.error(`Secondary IP unreachable: ${secondaryIp} unreachable`);
    //     // return;
    //   }
    // }

    // CORRECT CALL – use the utility function imported from windowUtils
    openEthernetStatus5022(nodeId);
  },
  [checkPingStatus]
);


const onOpenEthernetStatus5040 = useCallback(
  async ({ props }) => {
    const { nodeId, nodeData } = props;

     const Ip = nodeData.ip_address;

    // CORRECT CALL – use the utility function imported from windowUtils
    openEthernetStatus5040(nodeId);
  },
  [checkPingStatus]
);


const onOpenEthernetStatus5080 = useCallback(
  async ({ props }) => {
    const { nodeId, nodeData } = props;

     const Ip = nodeData.ip_address;

    // CORRECT CALL – use the utility function imported from windowUtils
    openEthernetStatus5080(nodeId);
  },
  [checkPingStatus]
);

const onOpenEthoptcounterStatus5022 = useCallback(
  async ({ props }) => {
    const { nodeId, nodeData } = props;

     const Ip = nodeData.ip_address;

  //   //  console.log(nodeData);

    // CORRECT CALL – use the utility function imported from windowUtils
    openEthoptcounterStatus5022(nodeId);
  },
  [checkPingStatus]
);



const onOpenEthoptcounterStatus5040 = useCallback(
  async ({ props }) => {
    const { nodeId, nodeData } = props;

     const Ip = nodeData.ip_address;
 
    // CORRECT CALL – use the utility function imported from windowUtils
    openEthoptcounterStatus5040(nodeId);
  },
  [checkPingStatus]
);


const onOpenEthoptcounterStatus5080 = useCallback(
  async ({ props }) => {
    const { nodeId, nodeData } = props;

     const Ip = nodeData.ip_address; 

    // CORRECT CALL – use the utility function imported from windowUtils
    openEthoptcounterStatus5080(nodeId);
  },
  [checkPingStatus]
);




const onOpenRstpStatus5022 = useCallback(
  async ({ props }) => {
    const { nodeId, nodeData } = props;

     const Ip = nodeData.ip_address;
 
    // CORRECT CALL – use the utility function imported from windowUtils
    openRstpStatus5022(nodeId);
  },
  [checkPingStatus]
);

const onOpenRstpStatus5040 = useCallback(
  async ({ props }) => {
    const { nodeId, nodeData } = props;

     const Ip = nodeData.ip_address;

  
    // CORRECT CALL – use the utility function imported from windowUtils
    openRstpStatus5040(nodeId);
  },
  [checkPingStatus]
);

const onOpenRstpStatus5080 = useCallback(
  async ({ props }) => {
    const { nodeId, nodeData } = props;

     const Ip = nodeData.ip_address;

    // CORRECT CALL – use the utility function imported from windowUtils
    openRstpStatus5080(nodeId);
  },
  [checkPingStatus]
);

const onOpenPortMapping = useCallback(
  ({ props }) => {
    const { nodeId, nodeData } = props;

    const model = String(
      nodeData.device_model || nodeData.model || ""
    );

    const portCount = model === "5080" ? 8 : 4;

    openPortMapping(nodeId, { portCount });
  },
  []
);

const onOpenLedStatus5022 = useCallback(
  async ({ props }) => {
    const { nodeId, nodeData } = props;

     const Ip = nodeData.ip_address;

    // CORRECT CALL – use the utility function imported from windowUtils
    openLedStatus5022(nodeId);
  },
  [checkPingStatus]
);


  useEffect(() => {
    const handleBeforeUnload = () => {
      // Iterate through all open windows and close them
      Object.values(openWindows).forEach((popupWindow) => {
        if (popupWindow && !popupWindow.closed) {
          popupWindow.close();
        }
      });
      // Clear the openWindows state
      setOpenWindows({});
    };

    // Add the event listener for beforeunload
    window.addEventListener('beforeunload', handleBeforeUnload);

    // Cleanup the event listener on component unmount
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [openWindows]); // Depend on openWindows to ensure the latest state is used

  const openWindowHandler = useCallback(
    (nodeId, windowType, openWindowFn, extraParams = {}) => {
      const windowKey = `${windowType}_${nodeId}`;
      if (openWindows[windowKey] && !openWindows[windowKey].closed) {
        openWindows[windowKey].focus();
        return;
      }

      const newWindow = openWindowFn(nodeId, extraParams);
      if (newWindow) {
        setOpenWindows((prev) => ({
          ...prev,
          [windowKey]: newWindow,
        }));

        newWindow.onbeforeunload = () => {
          setOpenWindows((prev) => {
            const updated = { ...prev };
            delete updated[windowKey];
            return updated;
          });
        };
      }
    },
    [openWindows]
  );

  const onOpenTansyLitePortStatus = useCallback(
    async ({ props }) => {
      const { nodeId } = props;
      openWindowHandler(nodeId, 'tansyLiteE1PortStatus', openTansyLiteE1PortStatus);
    },
    [openWindowHandler],
  );

  const onOpenTansyLiteSwitchPortConfiguration = useCallback(
    async ({ props }) => {
      const { nodeId } = props;
      openWindowHandler(nodeId, 'tansyLiteSwitchPortConfiguration', openTansyLiteSwitchPortConfiguration);
    },
    [openWindowHandler],
  );

  const onOpenTansyLiteSwitchRstpConfiguration = useCallback(
    async ({ props }) => {
      const { nodeId } = props;
      openWindowHandler(nodeId, 'tansyLiteSwitchRstpConfiguration', openTansyLiteSwitchRstpConfiguration);
    },
    [openWindowHandler],
  );

  const onOpenTansyLiteSwitchVlanConfiguration = useCallback(
    async ({ props }) => {
      const { nodeId } = props;
      openWindowHandler(nodeId, 'tansyLiteSwitchVlanConfiguration', openTansyLiteSwitchVlanConfiguration);
    },
    [openWindowHandler],
  );

  const onOpenTansyLiteSwitchQosConfiguration = useCallback(
    async ({ props }) => {
      const { nodeId } = props;
      openWindowHandler(nodeId, 'tansyLiteSwitchQosConfiguration', openTansyLiteSwitchQosConfiguration);
    },
    [openWindowHandler],
  );

  const onOpenTansyLiteE1PortConfiguration = useCallback(
    async ({ props }) => {
      const { nodeId } = props;
      openWindowHandler(nodeId, 'tansyLiteE1PortConfiguration', openTansyLiteE1PortConfiguration);
    },
    [openWindowHandler],
  );

  const onOpenTansyLiteSlotConfiguration = useCallback(
    async ({ props }) => {
      const { nodeId } = props;
      openWindowHandler(nodeId, 'tansyLiteSlotConfiguration', openTansyLiteSlotConfiguration);
    },
    [openWindowHandler],
  );

  const onOpenTansyLiteOpticalInterfaceConfiguration = useCallback(
    async ({ props }) => {
      const { nodeId } = props;
      openWindowHandler(nodeId, 'tansyLiteOpticalInterfaceConfiguration', openTansyLiteOpticalInterfaceConfiguration);
    },
    [openWindowHandler],
  );

  const onOpenTansyLiteClockConfiguration = useCallback(
    async ({ props }) => {
      const { nodeId } = props;
      openWindowHandler(nodeId, 'tansyLiteClockConfiguration', openTansyLiteClockConfiguration);
    },
    [openWindowHandler],
  );

  const onOpenTansyLiteTimeSlotMapping = useCallback(
    async ({ props }) => {
      const { nodeId } = props;
      openWindowHandler(nodeId, 'tansyLiteTimeSlotMapping', openTansyLiteTimeSlotMapping);
    },
    [openWindowHandler],
  );

  const onOpenTansyLiteRtcConfiguration = useCallback(
    async ({ props }) => {
      const { nodeId } = props;
      openWindowHandler(nodeId, 'tansyLiteRtcConfiguration', openTansyLiteRtcConfiguration);
    },
    [openWindowHandler],
  );

  const onOpenTansyLiteRstpStatus = useCallback(
    async ({ props }) => {
      const { nodeId } = props;
      openWindowHandler(nodeId, 'tansyLiteRstpStatus', openTansyLiteRstpStatus);
    },
    [openWindowHandler],
  );

  const onOpenTansyLiteEthernetSwitchStatus = useCallback(
    async ({ props }) => {
      const { nodeId } = props;
      openWindowHandler(nodeId, 'tansyLiteEthernetSwitchStatus', openTansyLiteEthernetSwitchStatus);
    },
    [openWindowHandler],
  );

  const onOpenTansyLiteEthernetCounters = useCallback(
    async ({ props }) => {
      const { nodeId } = props;
      openWindowHandler(nodeId, 'tansyLiteEthernetCounters', openTansyLiteEthernetCounters);
    },
    [openWindowHandler],
  );

  const onOpenTansyLiteArpTable = useCallback(
    async ({ props }) => {
      const { nodeId } = props;
      openWindowHandler(nodeId, 'tansyLiteArpTable', openTansyLiteArpTable);
    },
    [openWindowHandler],
  );

  const onOpenTansyLiteE1PortTimeSlotMapping = useCallback(
    async ({ props }) => {
      const { nodeId } = props;
      openWindowHandler(nodeId, 'tansyLiteE1PortTimeSlotMapping', openTansyLiteE1PortTimeSlotMapping);
    },
    [openWindowHandler],
  );

  const onOpenTansyLiteSlotStatus = useCallback(
    async ({ props }) => {
      const { nodeId } = props;
      openWindowHandler(nodeId, 'tansyLiteSlotStatus', openTansyLiteSlotStatus);
    },
    [openWindowHandler],
  );

  const onOpenTansyLiteOpticalLogicalEthPortStatus = useCallback(
    async ({ props }) => {
      const { nodeId } = props;
      openWindowHandler(nodeId, 'tansyLiteOpticalLogicalEthPortStatus', openTansyLiteOpticalLogicalEthPortStatus);
    },
    [openWindowHandler],
  );

  const onOpenTansyLiteLog = useCallback(
    async ({ props }) => {
      const { nodeId } = props;
      openWindowHandler(nodeId, 'tansyLiteLog', openTansyLiteLog);
    },
    [openWindowHandler],
  );
   const onOpenTansyFrontPanel = useCallback(
      async ({ props }) => {  
      const { nodeId, nodeData } = props;
      // const primaryIp = nodeData.primary_ip;
      // const secondaryIp = nodeData.secondary_ip;

      // if (!primaryIp) {
      //   console.error('Primary IP is missing for this node.');
      //   toast.error('Primary IP is missing for this node.');
      //   return;
      // }

      // const isPrimaryReachable = await checkPingStatus(primaryIp);
      // if (!isPrimaryReachable) {
      //   return;
      // }

      // let isSecondaryReachable = true;
      // if (secondaryIp) {
      //   isSecondaryReachable = await checkPingStatus(secondaryIp);
      //   if (!isSecondaryReachable) {
      //     return;
      //   }
      // }

      openWindowHandler(nodeId, 'tansyfrontpanel', openTansyFrontPanel);
    },
    [ openWindowHandler],

  );

  useEffect(() => {
    if (showDeleteModal && passwordInputRef.current) {
      passwordInputRef.current.focus();
    }
  }, [showDeleteModal]);

  useEffect(() => {
    const newSocket = io(API_BASE_URL, {
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    newSocket.on('connect', () => {
      // console.log('Connected to Socket.IO server');
    });

    newSocket.on('connect_error', (error) => {
      console.error('Socket.IO connection error:', error);
    });

    setSocket(newSocket);

    return () => newSocket.disconnect();
  }, []);

  useEffect(() => {
    if (!socket) return;

    const applyPortStatuses = (devices) => {
      const updates = Array.isArray(devices) ? devices : [];
      for (const device of updates) {
        const nodeId = String(device.nodeId);
        portStatusByNodeRef.current.set(nodeId, {
          ...(portStatusByNodeRef.current.get(nodeId) || {}),
          ...(device.portStatus || {}),
        });
      }

      setAllNodes((prevNodes) => {
        let changed = false;
        const nextNodes = prevNodes.map((node) => {
          const portStatus = portStatusByNodeRef.current.get(node.id);
          if (!portStatus || node.data.portStatus === portStatus) return node;
          changed = true;
          return { ...node, data: { ...node.data, portStatus } };
        });
        return changed ? nextNodes : prevNodes;
      });
    };

    const onSnapshot = ({ devices }) => applyPortStatuses(devices);
    const onUpdate = (device) => applyPortStatuses([device]);
    const requestSnapshot = () => socket.emit('requestPortStatusSnapshot');

    socket.on('portStatusSnapshot', onSnapshot);
    socket.on('portStatusUpdate', onUpdate);
    socket.on('connect', requestSnapshot);
    if (socket.connected) requestSnapshot();

    return () => {
      socket.off('portStatusSnapshot', onSnapshot);
      socket.off('portStatusUpdate', onUpdate);
      socket.off('connect', requestSnapshot);
    };
  }, [socket]);

 
  const getDescendantDeviceIds = (nodes, locationId) => {
    const deviceIds = [];
    const parentMap = {};
    nodes.forEach((node) => {
      const parentId = node.parent_id === null ? 'root' : String(node.parent_id);
      if (!parentMap[parentId]) {
        parentMap[parentId] = [];
      }
      parentMap[parentId].push(node);
    });

    const findDevices = (parentId) => {
      const children = parentMap[String(parentId)] || [];
      children.forEach((node) => {
        if (node.type === 'device') {
          deviceIds.push(String(node.id));
        }
        findDevices(node.id);
      });
    };

    findDevices(locationId);
    return deviceIds;
  };

  useEffect(() => {
    const updateDisplayedNodes = async () => {
      const hierarchicalData = await axios.get(`${API_BASE_URL}/api/all-hierarchical-data`, {
        headers: { 'Content-Type': 'application/json' },
        withCredentials: true,
      }).then(res => res.data).catch(() => []);
      
      let filteredDeviceIds = [];
      // console.log("updateDisplayedNodes");
      if (selectedLocationId && selectedLocationType === 'device') {
        filteredDeviceIds = [String(selectedLocationId)];
      } else if (selectedLocationId && selectedLocationType !== 'device') {
        filteredDeviceIds = getDescendantDeviceIds(hierarchicalData, String(selectedLocationId));
        if (filteredDeviceIds.length === 0) {
          toast.info('No devices found in this location.');
        }
      } else {
        filteredDeviceIds = allNodes.map(node => node.id);
      }

      setNodes(allNodes.filter(node => filteredDeviceIds.includes(node.id)));
    };

    updateDisplayedNodes();
  }, [selectedLocationId, selectedLocationType, allNodes]);

  useEffect(() => {
    if (!socket) return;
          // console.log("allNodes");

    const hasNodeDataChanged = (prevData, newData) => {
      return (
        prevData.pingStatus !== newData.pingStatus ||
        prevData.pingLatency !== newData.pingLatency ||
        prevData.packetLoss !== newData.packetLoss
      );
    };

    const recalculateStandbyFields = (nodes) => {
      return nodes.map((node) => {
        const standbyNode = nodes.find(
          (otherNode) =>
            otherNode.data.primary_ip === node.data.standby_ip &&
            otherNode.id !== node.id
        );
        return {
          ...node,
          data: {
            ...node.data,
            standby_station_primary_id: standbyNode ? standbyNode.data.station_primary_id : null,
            standby_node_name: standbyNode ? standbyNode.data.name : null,
          },
        };
      });
    };

    socket.on('deviceStatusUpdate', (statusData) => {
      setAllNodes((prevNodes) => {
        let hasChanges = false;
        const updatedNodes = prevNodes.map((node) => {
          const pingResult = statusData.pingResults.find(
            (result) => String(result.id) === node.id
          );
          if (pingResult) {
            const newNodeData = {
              ...node.data,
              pingStatus: pingResult.status,
              pingLatency: pingResult.latency,
              packetLoss: pingResult.packetLoss,
            };
            if (hasNodeDataChanged(node.data, newNodeData)) {
              hasChanges = true;
              return { ...node, data: newNodeData };
            }
          }
          return node;
        });
        return hasChanges ? updatedNodes : prevNodes;
      });
    });

    socket.on('deviceStatusError', (errorData) => {
      console.error('Device status update error:', errorData.error);
    });

    socket.on('nodeCreated', (newNode) => {
      if (newNode.type !== 'device') return;
      const nodeType = getReactFlowNodeType(newNode.device_type, newNode.device_model);
        // newNode.device_model === '5022'
        //   ? 'NodeIcon5022'
        //   : newNode.device_type === 'FNMUX FIELD UNIT' && newNode.station_mode === 'Server'
        //   ? 'FnmuxFieldUnitServer'
        //   : 'FnmuxFieldUnitClient';
      
      setAllNodes((prevNodes) => {
        const newReactFlowNode = {
          id: String(newNode.id),
          position: { x: newNode.x_coordinate, y: newNode.y_coordinate },
          data: {
            ...newNode,
            type: newNode.device_type || '',
            primary_ip: newNode.primary_ip || newNode.ip_address || '',
            secondary_ip: newNode.secondary_ip || '',
            community: newNode.community || 'public',
            model: newNode.device_model || '',
            isHighlighted: true,
            standby_station_primary_id: null,
            standby_node_name: null,
          },
          type: nodeType,
        };
        
        const updatedNodes = recalculateStandbyFields([...prevNodes, newReactFlowNode]);
        
        setTimeout(() => {
          setAllNodes((currentNodes) =>
            currentNodes.map((node) =>
              node.id === String(newNode.id)
                ? { ...node, data: { ...node.data, isHighlighted: false } }
                : node
            )
          );
        }, 5000);
        
        return updatedNodes;
      });
    });

    socket.on('nodeUpdated', (updatedNode) => {
      setAllNodes((prevNodes) => {
        const updatedNodes = prevNodes.map((node) => {
          if (node.id === String(updatedNode.id)) {
            return {
              ...node,
              data: {
                ...node.data,
                ...updatedNode,
                primary_ip: updatedNode.primary_ip || updatedNode.ip_address || node.data.primary_ip,
                secondary_ip: updatedNode.secondary_ip || node.data.secondary_ip,
                community: updatedNode.community || node.data.community,
                model: updatedNode.device_model || node.data.model,
                type: updatedNode.device_type || node.data.type,
              },
              position: {
                x: updatedNode.x_coordinate,
                y: updatedNode.y_coordinate,
              },
              type: getReactFlowNodeType(updatedNode.device_type, updatedNode.device_model),
                  
            };
          }
          return node;
        });

        return recalculateStandbyFields(updatedNodes);
      });
    });

    socket.on('nodeDeleted', ({ nodeId }) => {
      setAllNodes((prevNodes) => {
        const remainingNodes = prevNodes.filter((node) => node.id !== String(nodeId));
        const updatedNodes = recalculateStandbyFields(remainingNodes);
        return updatedNodes;
      });
      setNodes((prevNodes) => prevNodes.filter((node) => node.id !== String(nodeId)));
      setEdges((prevEdges) =>
        prevEdges.filter(
          (edge) => edge.source !== String(nodeId) && edge.target !== String(nodeId)
        )
      );
      // Close any open modals for the deleted node
      setEditingNodes((prev) => prev.filter((node) => node.id !== String(nodeId)));
      setFUServerNodes((prev) => prev.filter((node) => node.id !== String(nodeId)));
      setCUNodes((prev) => prev.filter((node) => node.id !== String(nodeId)));
      setFUClientNodes((prev) => prev.filter((node) => node.id !== String(nodeId)));
    });

    return () => {
      socket.off('deviceStatusUpdate');
      socket.off('deviceStatusError');
      socket.off('nodeCreated');
      socket.off('nodeUpdated');
      socket.off('nodeDeleted');
    };
  }, [socket, allNodes]);

  const updateExtent = useCallback(() => {
    if (mainPanelRef.current) {
      const { clientWidth, clientHeight } = mainPanelRef.current;
      const scaleFactor = 2;
      const dynamicWidth = Math.max(clientWidth * scaleFactor, MIN_WIDTH);
      const dynamicHeight = Math.max(clientHeight * scaleFactor, MIN_HEIGHT);
      setExtent([[0, 0], [dynamicWidth, dynamicHeight]]);
    }
  }, []);

  useEffect(() => {
    updateExtent();
    window.addEventListener('resize', updateExtent);
    return () => window.removeEventListener('resize', updateExtent);
  }, [updateExtent]);

  useEffect(() => {
    if (reactFlowInstance && isInitialRender.current) {
      reactFlowInstance.setViewport({ x: 0, y: 0, zoom: 1 });
      isInitialRender.current = false;
    }
  }, [reactFlowInstance]);

  const onNodesChange = useCallback((changes) => {
    setNodes((nds) => applyNodeChanges(changes, nds));
  }, []);

  const onEdgesChange = useCallback((changes) => {
    setEdges((eds) => applyEdgeChanges(changes, eds));
  }, []);

  const onConnect = useCallback((connection) => {
    setEdges((eds) => addEdge(connection, eds));
  }, []);

  const onNodeContextMenu = useCallback(
    (event, node) => {
      event.preventDefault();
      setContextNodeData(node.data);
      const props = { nodeId: node.id, nodeData: node.data };

      const menuId = getContextMenuIdForNode(node.data);
      showNodeContextMenu({ event, props, id: menuId });

    },
    [showNodeContextMenu]
  );

  const onPaneContextMenu = useCallback(
    (event) => {
      event.preventDefault();
      if (reactFlowInstance) {
        const position = reactFlowInstance.screenToFlowPosition({
          x: event.clientX,
          y: event.clientY,
        });
        contextMenuPositionRef.current = position;
        showPaneContextMenu({ event });
      }
    },
    [reactFlowInstance, showPaneContextMenu]
  );


  const onDeleteNode = useCallback(async ({ props }) => {
    if (privilegeLevel === "LP") {
      toast.warn('Requires High privileges to perform this action. Contact Admin.');
      return;
    }
    const { nodeId, nodeData } = props;
    if (!nodeId) {
      toast.error('No node selected for deletion.');
      return;
    }

    let isForceDelete = false;

    // Check if the node is reachable
    const primaryIp = nodeData.primary_ip;
    const secondaryIp = nodeData.secondary_ip;

    if (primaryIp) {
      const isPrimaryReachable = await checkPingStatus(primaryIp);
      if (!isPrimaryReachable) {
        isForceDelete = true; // Node is down, trigger force delete
      } else if (secondaryIp) {
        const isSecondaryReachable = await checkPingStatus(secondaryIp);
        if (!isSecondaryReachable) {
          isForceDelete = true; // Secondary IP is down, trigger force delete
        }
      }
    } else {
      isForceDelete = true; // No primary IP, treat as down
    }

    setDeleteNodeData({ nodeId, nodeName: nodeData.name, isForceDelete });
      setShowDeleteModal(true);
    }, [checkPingStatus, privilegeLevel]);

  // handleDeleteNode: Executes the deletion API call
  const handleDeleteNode = useCallback(async () => {
    if (!userPassword) {
      toast.warn('Please enter your password to proceed.');
      return;
    }
    if (!isDeleteConfirmed) {
      toast.warn('Please confirm the deletion by checking the box.');
      return;
    }

    setIsDeleting(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/hierarchical-data/${deleteNodeData.nodeId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: userName,
          password: userPassword,
          forceDelete: deleteNodeData.isForceDelete || false,
        }),
        credentials: 'include',
      });

      if (response.status === 204|| response.status === 200) {
        toast.success(deleteNodeData.isForceDelete ? 'Node force deleted successfully ' : 'Node deleted successfully');
        setShowDeleteModal(false);
        setUserPassword('');
        setIsDeleteConfirmed(false);
        setDeleteNodeData(null);
      } else {
        const data = await response.json();
        if (response.status === 401) {
          toast.error(data.message || 'Invalid password.');
          setUserPassword('');
          passwordInputRef.current?.focus();
        } else if (response.status === 404) {
          toast.error(data.message || 'Node not found.');
        } else if (response.status === 409) {
          toast.error(data.error || data.message || 'Failed to delete node due to dependencies.');
        } else {
          toast.error(data.message || 'Failed to delete node.');
        }
      }
    } catch (error) {
      console.error('Error deleting node:', error);
      toast.error('Failed to delete node due to a network or server error.');
    } finally {
      setIsDeleting(false);
    }
  }, [userName, userPassword, isDeleteConfirmed, deleteNodeData]);

  // Helper to close the delete modal
  const closeDeleteModal = useCallback(() => {
    setShowDeleteModal(false);
    setUserPassword('');
    setIsDeleteConfirmed(false);
    setDeleteNodeData(null);
  }, []);


  const handlePasswordKeyDown = (e) => {
    e.stopPropagation();
  };

  const handleCreateNodeFromSource = useCallback((position, deviceType = '') => {
    contextMenuPositionRef.current = position;
    setPreselectedDeviceType(deviceType);
    setShowCreateModal(true);
  }, []);

  const onCreateNodeType = useCallback(
    (deviceType) => {
      handleCreateNodeFromSource(contextMenuPositionRef.current, deviceType);
    },
    [handleCreateNodeFromSource]
  );

  const onViewProperties = useCallback(({ props }) => {
    const { nodeData } = props;
    setSelectedNode(nodeData);
    setIsSidebarOpen(true);
  }, []);

  const onIcmpPingNodeprimary = useCallback(({ props }) => {
    const { nodeData } = props;
    if (!nodeData.ip_address) { //if (!nodeData.primary_ip) {
      console.error('No primary IP address available for ping');
      return;
    }
    setActiveTool('icmpPing');
    setSelectedNodeIp({ ip: nodeData.ip_address, autoPing: true });
    setIsToolsSidebarOpen(true);
  }, []);

  const onIcmpPingNodesecondary = useCallback(({ props }) => {
    const { nodeData } = props;
    if (!nodeData.secondary_ip) {
      console.error('No secondary IP address available for ping');
      return;
    }
    setActiveTool('icmpPing');
    setSelectedNodeIp({ ip: nodeData.secondary_ip, autoPing: true });
    setIsToolsSidebarOpen(true);
  }, []);


  const onTelnetNodeprimary = useCallback(async ({ props }) => {
    const { nodeId, nodeData } = props;
    const ipAddress = nodeData.ip_address;

    if (!ipAddress) {
      console.error('No primary IP address available for Telnet');
      toast.error('No primary IP address available for Telnet');
      return;
    }

    try {
      // // Log Telnet access to the backend
      // console.log(
      //   `Sending Telnet request for nodeId=${nodeId}, ipType=primary, ipAddress=${ipAddress}`,
      // );
      // const response = await axios.post(
      //   `${API_BASE_URL}/api/telnet`,
      //   { nodeId, ipType: 'primary' },
      //   {
      //     headers: {
      //       'Content-Type': 'application/json',
      //       // Ensure JWT token is included for authentication
      //       Authorization: `Bearer ${localStorage.getItem('token')}`, // Adjust based on how your app stores the token
      //     },
      //     withCredentials: true,
      //   },
      // );
      // console.log(
      //   `Telnet request successful for nodeId=${nodeId}: ${JSON.stringify(response.data)}`,
      // );

      // Proceed with Telnet connection
      const telnetUrl = `telnet:${ipAddress}`;
      const link = document.createElement('a');
      link.href = telnetUrl;
      link.click();
      link.remove();
      // toast.success(
      //   `Initiated Telnet connection to primary IP: ${ipAddress}`,
      // );
    } catch (error) {
      console.error(
        `Error logging Telnet access for nodeId=${nodeId}, ipType=primary: ${error.message}`,
      );
      toast.error(
        'Failed to log Telnet access: ' +
          (error.response?.data?.error || error.message),
      );
    }
  }, []);

  const onTelnetNodesecondary = useCallback(async ({ props }) => {
    const { nodeId, nodeData } = props;
    const ipAddress = nodeData.secondary_ip;

    if (!ipAddress) {
      console.error('No secondary IP address available for Telnet');
      toast.error('No secondary IP address available for Telnet');
      return;
    }

    try {
      // Log Telnet access to the backend
      // console.log(
      //   `Sending Telnet request for nodeId=${nodeId}, ipType=secondary, ipAddress=${ipAddress}`,
      // );
      const response = await axios.post(
        `${API_BASE_URL}/api/telnet`,
        { nodeId, ipType: 'secondary' },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('token')}`, // Adjust based on how your app stores the token
          },
          withCredentials: true,
        },
      );
      // console.log(
      //   `Telnet request successful for nodeId=${nodeId}: ${JSON.stringify(response.data)}`,
      // );

      // Proceed with Telnet connection
      const telnetUrl = `telnet:${ipAddress}`;
      const link = document.createElement('a');
      link.href = telnetUrl;
      link.click();
      link.remove();
      // toast.success(
      //   `Initiated Telnet connection to secondary IP: ${ipAddress}`,
      // );
    } catch (error) {
      console.error(
        `Error logging Telnet access for nodeId=${nodeId}, ipType=secondary: ${error.message}`,
      );
      toast.error(
        'Failed to log Telnet access: ' +
          (error.response?.data?.error || error.message),
      );
    }
  }, []);


  const closeCreateModal = () => {
    setShowCreateModal(false);
    setPreselectedDeviceType('');
  };

  const createNewNode = async (nodeDataFromModal) => {
    const { setIsCreating } = nodeDataFromModal; // Destructure setIsCreating callback

    const stationId = parseInt(nodeDataFromModal.stationPrimaryId);
    const MAX_STATION_ID = 254 * 128; // 32512


  console.log(nodeDataFromModal);


    const { x, y } = contextMenuPositionRef.current;
    const newNodeData = {
      name: nodeDataFromModal.nodeName,
      type: 'device',
      parent_id: nodeDataFromModal.locationId,
      division_name: nodeDataFromModal.divisionName,

      ip_address: nodeDataFromModal.ipaddress,
      device_model: nodeDataFromModal.model,
    // no_of_client_stations: nodeDataFromModal.noOfClientStations,
      community: nodeDataFromModal.snmpCommunity,
      x_coordinate: x,
      y_coordinate: y,
      device_type: nodeDataFromModal.deviceType,
    };

    try {
      const response = await axios.get(`${API_BASE_URL}/api/all-hierarchical-data`, {
        headers: { Accept: 'application/json' },
        withCredentials: true,
      });

      const existingNodes = response.data;
      const isDuplicate = existingNodes.some(
        (node) =>
          node.name.toLowerCase() === newNodeData.name.toLowerCase() &&
          node.type === 'device'
      );

      if (isDuplicate) {
        toast.warn('A device with this name already exists.');
        setIsCreating(false); // Reset loading state
        return;
      }

      const postResponse = await axios.post(
        `${API_BASE_URL}/api/hierarchical-data`,
        newNodeData,
        {
          headers: { 'Content-Type': 'application/json' },
          withCredentials: true,
        }
      );
      const createdNode = postResponse.data;
      if (createdNode) {
        const newNodeId = String(createdNode.id);
        setHighlightedNodeId(newNodeId);
        closeCreateModal();
        toast.success('Node created successfully!');
        setTimeout(() => {
          setHighlightedNodeId(null);
          setNodes((prevNodes) =>
            prevNodes.map((node) => ({
              ...node,
              data: { ...node.data, isHighlighted: false },
            }))
          );
        }, 5000);
      }
    } catch (error) {
      console.error('Error creating node:', error);
      const errorMessage = error.response?.data?.error || error.response?.data?.message || 'Failed to create node';

      if (error.response?.status === 400) {
        if (errorMessage.includes('Station primary ID 255 is not allowed')) {
          toast.warn('Station Primary ID 255 is not allowed. Please choose a different ID.');
        } else if (errorMessage.includes('Generated fourth octet (0 or 255) is not allowed')) {
          toast.warn('The Station Primary ID generates an invalid IP address (ending in 0 or 255). Please use a different ID.');
        } else if (errorMessage.includes('Station primary ID must be a positive number')) {
          toast.warn('Station Primary ID must be a positive number.');
        } else if (errorMessage.includes('Generated invalid IP address')) {
          toast.warn('The Station Primary ID results in an invalid IP address. Please try a different ID.');
        } else if (errorMessage.includes('Invalid station primary ID for IP generation')) {
          toast.warn('Invalid ID Entered, Refer User Manual for valid IDs');
        } else {
          toast.error(errorMessage);
        }
      } else if (error.response?.status === 409) {
        if (errorMessage.includes('name already exists')) {
          toast.warn('A device with this name already exists.');
        } else if (errorMessage.includes('IP address already exists')) {
          toast.warn('A node with this IP address already exists.');
        } else if (errorMessage.includes('Station Primary ID already exists')) {
          toast.warn('A node with this Station Primary ID already exists.');
        } else {
          toast.warn('A device with this name, IP address, or Station Primary ID already exists.');
        }
      }else {
        toast.error('An error occurred while creating the node. Please try again.');
      }
      setIsCreating(false); // Reset loading state on error
    }
  };

  const updateNode = async (updatedNode, newPosition = null) => {
    if (!updatedNode || !updatedNode.id) return;
    try {
      const updateData = {
        ...(updatedNode.name && { name: updatedNode.name }),
        ...(updatedNode.ip_address && { ip_address: updatedNode.ip_address }),
        ...(updatedNode.community && { community: updatedNode.community }),
        ...(updatedNode.parent_id !== undefined && { parent_id: updatedNode.parent_id }),
        ...(newPosition && {
          x_coordinate: Math.round(newPosition.x),
          y_coordinate: Math.round(newPosition.y),
        }),
      };

      const response = await axios.patch(
        `${API_BASE_URL}/api/hierarchical-data/${updatedNode.id}`,
        updateData,
        {
          headers: { 'Content-Type': 'application/json' },
          withCredentials: true,
        }
      );

      if (response.status === 200) {
        // Only show toast for non-position updates to avoid spamming
        if (Object.keys(updateData).length > 2 || !newPosition) {
          toast.success('Node updated successfully.');
        }
        closeEditModal(updatedNode.id);
        
        // Update frontend state to ensure consistency
        setNodes((nds) =>
          nds.map((n) =>
            n.id === updatedNode.id
              ? {
                  ...n,
                  position: newPosition || n.position,
                  data: {
                    ...n.data,
                    ...updateData,
                    x_coordinate: newPosition ? newPosition.x : n.data.x_coordinate,
                    y_coordinate: newPosition ? newPosition.y : n.data.y_coordinate,
                  },
                }
              : n
          )
        );
        setAllNodes((nds) =>
          nds.map((n) =>
            n.id === updatedNode.id
              ? {
                  ...n,
                  position: newPosition || n.position,
                  data: {
                    ...n.data,
                    ...updateData,
                    x_coordinate: newPosition ? newPosition.x : n.data.x_coordinate,
                    y_coordinate: newPosition ? newPosition.y : n.data.y_coordinate,
                  },
                }
              : n
          )
        );
      }
    } catch (error) {
      console.error('Error updating node:', error);
      const errorMessage = error.response?.data?.message || 'Failed to update node.';
      if (error.response?.status === 409) {
        toast.warn(errorMessage || 'Duplicate node name or IP address.');
      } else if (error.response?.status === 403) {
        toast.warn(errorMessage || 'You do not have sufficient privileges to update this node.');
      } else {
        toast.error(errorMessage);
      }
      throw error; // Rethrow to handle in onNodeDragStop
    }
  };

  const onNodeDragStop = useCallback(
    async (_, node) => {
      try {
        // Optimistically update the node position in the frontend
        setNodes((nds) =>
          nds.map((n) =>
            n.id === node.id ? { ...n, position: { ...node.position } } : n
          )
        );
        setAllNodes((nds) =>
          nds.map((n) =>
            n.id === node.id ? { ...n, position: { ...node.position } } : n
          )
        );

        // Send the update to the backend
        await updateNode({ id: node.id }, node.position);
      } catch (error) {
        // Revert the position in the frontend if the backend update fails
        setNodes((nds) =>
          nds.map((n) =>
            n.id === node.id
              ? {
                  ...n,
                  position: { x: n.data.x_coordinate, y: n.data.y_coordinate },
                }
              : n
          )
        );
        setAllNodes((nds) =>
          nds.map((n) =>
            n.id === node.id
              ? {
                  ...n,
                  position: { x: n.data.x_coordinate, y: n.data.y_coordinate },
                }
              : n
          )
        );
      }
    },
    [updateNode]
  );




  const { modals: maintenanceModals, actions: maintenanceActions } = NodeMaintenanceActions({userName, privilegeLevel   });

  // Updated Delete Modal JSX
  const deleteModal = (
showDeleteModal && deleteNodeData && (
  <Draggable nodeRef={deleteModalRef}>
    <div
      ref={deleteModalRef}
      className="fixed inset-0 flex items-center justify-center z-50 cursor-move"
      role="dialog"
      aria-labelledby="delete-node-modal-title"
      aria-modal="true"
      onKeyDown={(e) => {
        if (e.key === 'Escape') closeDeleteModal();
        e.stopPropagation();
      }}
      tabIndex={-1}
    >
      <div className="bg-white/95 p-6 rounded-2xl shadow-2xl w-full max-w-md sm:w-96 border border-gray-200 transition-all duration-300 scale-100 hover:scale-[1.01]">
        <h2
          id="delete-node-modal-title"
          className="text-lg font-semibold text-red-700 mb-3 flex items-center"
        >
          {deleteNodeData.isForceDelete ? '⚠️ Confirm Force Deletion' : '🗑️ Confirm Node Deletion'}
        </h2>

        <p className="text-gray-700 mb-5 text-sm leading-relaxed">
          Are you sure you want to{' '}
          <strong>{deleteNodeData.isForceDelete ? 'force ' : ''}delete</strong>{' '}
          the node{' '}
          <strong className="text-gray-900">{deleteNodeData.nodeName}</strong>?
          <br />
          This action cannot be reversed.
          {deleteNodeData.isForceDelete ? (
            <>
              <br />
              <span className="text-red-600 font-medium">⚠️ Notice:</span> Force
              deletion is triggered due to node unreachability. It will bypass
              mapping checks and may affect linked clients or servers.
            </>
          ) : (
            <>
              <br />
              All alarms of this node will be archived.
            </>
          )}
        </p>

        <label
          htmlFor="password-input"
          className="block text-sm font-medium text-gray-800 mb-2"
        >
          Your Password:
        </label>
        <input
          id="password-input"
          type="password"
          value={userPassword}
          onChange={(e) => setUserPassword(e.target.value)}
          onKeyDown={handlePasswordKeyDown}
          className="w-full p-2.5 border rounded-md text-sm focus:ring-2 focus:ring-blue-400 outline-none transition-all duration-200"
          placeholder="Enter your password"
          disabled={isDeleting}
          aria-required="true"
          ref={passwordInputRef}
        />

        <label className="flex items-start space-x-2 mt-4 mb-6">
          <input
            type="checkbox"
            checked={isDeleteConfirmed}
            onChange={(e) => setIsDeleteConfirmed(e.target.checked)}
            className="mt-0.5 cursor-pointer accent-red-600"
            disabled={isDeleting}
            aria-label={
              deleteNodeData.isForceDelete
                ? 'Confirm force deletion'
                : 'Confirm node deletion'
            }
          />
          <span className="text-sm text-gray-700 leading-tight">
            I confirm the{' '}
            <span className="font-medium text-gray-900">
              {deleteNodeData.isForceDelete ? 'force ' : ''}
              deletion
            </span>{' '}
            of this node.
          </span>
        </label>

        <div className="flex justify-end space-x-3">
          <button
            onClick={closeDeleteModal}
            className="bg-gray-200 hover:bg-gray-300 text-gray-800 px-4 py-2 rounded-md text-sm font-medium transition-colors duration-200 disabled:opacity-60 cursor-pointer"
            disabled={isDeleting}
            aria-label="Cancel deletion"
          >
            Cancel
          </button>

          <button
            onClick={handleDeleteNode}
            className={`px-4 py-2 rounded-md text-sm font-medium flex items-center justify-center transition-all duration-200 ${
              isDeleting
                ? 'bg-red-600/60 text-white cursor-not-allowed'
                : 'bg-red-600 hover:bg-red-700 text-white shadow-md cursor-pointer'
            }`}
            disabled={isDeleting}
            aria-label={
              deleteNodeData.isForceDelete
                ? 'Confirm force deletion'
                : 'Confirm deletion'
            }
          >
            {isDeleting ? (
              <>
                <RefreshCw size={16} className="animate-spin mr-2" />
                Deleting...
              </>
            ) : (
              deleteNodeData.isForceDelete ? 'Force Delete' : 'Delete'
            )}
          </button>
        </div>
      </div>
    </div>
  </Draggable>
)

  );
  return (
    <div
      className="relative w-full h-full bg-white"
      ref={mainPanelRef}
      onContextMenu={(e) => e.preventDefault()}
      style={{ overflow: 'hidden' }}
    >
      <ReactFlow
        nodes={nodes.map((node) => ({
          ...node,
          data: { ...node.data, isHighlighted: node.id === highlightedNodeId },
        }))}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        onNodeContextMenu={onNodeContextMenu}
        onPaneContextMenu={onPaneContextMenu}
        panOnDrag={true}
        elevateNodesOnSelect={true}
        panOnScroll={false}
        className="cursor-default"
        onInit={(instance) => {
          setReactFlowInstance(instance);
          updateExtent();
          instance.setViewport({ x: 0, y: 0, zoom: 1 });
        }}
        proOptions={{ hideAttribution: true }}
        nodeExtent={extent}
        translateExtent={extent}
        minZoom={0.6}
        maxZoom={15}
        nodesFocusable={true}
        defaultViewport={{ x: 0, y: 0, zoom: 1 }}
        onNodeDragStop={onNodeDragStop}
        onlyRenderVisibleElements={true}
      >
        <Controls />
        <Background variant="dots" color="#c0c0c0" size={4} />
      </ReactFlow>

    <Menu id={NODE_CONTEXT_MENU_ID}>
      <Submenu label="Tools">
        <Submenu label="Telnet">
          <Item
            onClick={({ props }) => {
              if (privilegeLevel == 'LP') {
                toast.warn(
                  'Requires High privileges to perform this action. Contact Admin.',
                );
                return;
              }
              onTelnetNodeprimary({ props });
            }}
          >
            <Terminal size={14} className="mr-2" /> Primary controller
          </Item>
          <Item
            onClick={({ props }) => {
              if (privilegeLevel == 'LP') {
                toast.warn(
                  'Requires High privileges to perform this action. Contact Admin.',
                );
                return;
              }
              onTelnetNodesecondary({ props });
            }}
          >
            <Terminal size={14} className="mr-2" /> Secondary controller
          </Item>
        </Submenu>
        <Submenu label="ICMP Ping">
          <Item onClick={onIcmpPingNodeprimary}>
            <Wifi size={14} className="mr-2" /> Primary Controller
          </Item>
          <Item onClick={onIcmpPingNodesecondary}>
            <Wifi size={14} className="mr-2" /> Secondary controller
          </Item>
        </Submenu>
      </Submenu>
      <Item
        onClick={({ props }) => {
          if (privilegeLevel == 'LP') {
            toast.warn(
              'Requires High privileges to perform this action. Contact Admin.',
            );
            return;
          }
          onDeleteNode({ props });
        }}
      >
        <Trash2 size={14} className="mr-2" /> Delete
      </Item>
      <Item onClick={onViewProperties}>
        <Info size={14} className="mr-2" /> View Properties
      </Item>
    </Menu>

    <Menu id={tansy_lite_CONTEXT_MENU_ID}>
      <Submenu label="Edit">
        <Item onClick={onEditNodeAttributes_5022}>
          <Edit size={14} className="mr-2" /> Edit Node Attributes
        </Item>
      </Submenu>

      <Submenu label="Configuration">
        <Submenu label="Switch Configuration">
          <Item onClick={onOpenTansyLiteSwitchPortConfiguration}>
            <Edit size={14} className="mr-2" /> Port Configuration
          </Item>
          <Item onClick={onOpenTansyLiteSwitchRstpConfiguration}>
            <Edit size={14} className="mr-2" /> RSTP Configuration
          </Item>
          <Item onClick={onOpenTansyLiteSwitchVlanConfiguration}>
            <Edit size={14} className="mr-2" /> VLAN Configuration
          </Item>
          {/* <Item onClick={onOpenTansyLiteSwitchQosConfiguration}>
            <Edit size={14} className="mr-2" /> QOS Configuration
          </Item> */}
        </Submenu>

        <Item onClick={onOpenTansyLiteE1PortConfiguration}>
          <Edit size={14} className="mr-2" /> E1 Port Configuration
        </Item>
        <Item onClick={onOpenTansyLiteSlotConfiguration}>
          <Edit size={14} className="mr-2" /> Slot Configuration
        </Item>
        <Item onClick={onOpenTansyLiteOpticalInterfaceConfiguration}>
          <Edit size={14} className="mr-2" /> Optical Interface Configuration
        </Item>
        <Item onClick={onOpenTansyLiteClockConfiguration}>
          <Edit size={14} className="mr-2" /> Clock configuration
        </Item>
        <Item onClick={onOpenTansyLiteTimeSlotMapping}>
          <Edit size={14} className="mr-2" /> Time slot Mapping
        </Item>
        {/* <Item onClick={onOpenTansyLiteRtcConfiguration}>
          <Edit size={14} className="mr-2" /> RTC Configuration
        </Item> */}
      </Submenu>

      <Submenu label="Status">
        <Item onClick={onOpenTansyLitePortStatus}>
          <Layers size={14} className="mr-2" /> E1 Port status
        </Item>
        <Item onClick={onOpenTansyLiteRstpStatus}>
          <Layers size={14} className="mr-2" /> RSTP Status
        </Item>
        <Item onClick={onOpenTansyLiteEthernetSwitchStatus}>
          <Layers size={14} className="mr-2" /> Ethernet switch status
        </Item>
        <Item onClick={onOpenTansyLiteEthernetCounters}>
          <Layers size={14} className="mr-2" /> Ethernet Counters
        </Item>
        {/* <Item onClick={onOpenTansyLiteArpTable}>
          <Layers size={14} className="mr-2" /> ARP Table
        </Item> */}
        <Item onClick={onOpenTansyLiteE1PortTimeSlotMapping}>
          <Layers size={14} className="mr-2" /> E1 Port time slot mapping
        </Item>
        <Item onClick={onOpenTansyLiteSlotStatus}>
          <Layers size={14} className="mr-2" /> Slot status
        </Item>
        <Item onClick={onOpenTansyLiteOpticalLogicalEthPortStatus}>
          <Layers size={14} className="mr-2" /> Optical logical Eth port status
        </Item>
        <Item onClick={onOpenTansyFrontPanel}>
          <Layers size={14} className="mr-2" /> GUI
        </Item>
        {/* <Item onClick={onOpenTansyLiteLog}>
          <Layers size={14} className="mr-2" /> Log
        </Item> */}
      </Submenu>

        <Submenu label="Maintenance">
            <Item
              onClick={async ({ props }) => {
                if (privilegeLevel == 'LP') {
                  toast.warn(
                    'Requires High privileges to perform this action. Contact Admin.',
                  );
                  return;
                }

                // ✅ ADD THIS: LOG SAVE_CONFIG_REQUEST - When user clicks Save Configuration
                try {
                  await axios.post(
                    `${API_BASE_URL}/api/log-activity`,
                    {
                      actionType: 'SAVE_CONFIG_REQUEST',
                      details: JSON.stringify({
                        userName: userName,
                        privilegeLevel: privilegeLevel,
                        // timestamp: new Date().toISOString(),
                        message: 'save_config_requested',
                        nodeId: props.nodeId,
                        nodeName: props.nodeData?.name || 'Unknown Node',
                        nodeType: props.nodeData?.device_type || 'Unknown',
                        Ip: props.nodeData?.ip_address|| 'N/A',
                        // secondaryIp: props.nodeData?.secondary_ip || 'N/A',
                        action: 'save_configuration',
                      }),
                      username: userName,
                    },
                    {
                      withCredentials: true,
                    },
                  );
                  // logger.info(
                  //   `Save Configuration requested for node ${props.nodeId} by user ${userName}`,
                  // );
                } catch (logError) {
                  console.error('Failed to log save config request:', logError);
                }

                // Execute the actual save configuration
                await maintenanceActions.onSaveConfiguration({ props });
              }}
            >
              <Save size={14} className="mr-2" />
              Save Configuration
            </Item>
            <Item
              onClick={({ props }) => {
                if (privilegeLevel == 'LP') {
                  toast.warn(
                    'Requires High privileges to perform this action. Contact Admin.',
                  );
                  return;
                }
                maintenanceActions.onReset({ props });
              }}
            >
              <RefreshCw size={14} className="mr-2" />
              Reset
            </Item>

             <Item
              onClick={({ props }) => {
                if (privilegeLevel == 'LP') {
                  toast.warn(
                    'Requires High privileges to perform this action. Contact Admin.',
                  );
                  return;
                }
                maintenanceActions.onLoadDefaultConfiguration({ props });
              }}
            >
              <RefreshCw size={14} className="mr-2" />
              LoadDefaultConfiguration
            </Item>
          </Submenu>


      <Submenu label="Tools">
         <Item
            onClick={({ props }) => {
              if (privilegeLevel == 'LP') {
                toast.warn(
                  'Requires High privileges to perform this action. Contact Admin.',
                );
                return;
              }

              onTelnetNodeprimary({ props });
            }}
          >
            <Terminal size={14} className="mr-2" /> Telnet
          </Item>

        {/* <Submenu label="Telnet">
          <Item
            onClick={({ props }) => {
              if (privilegeLevel == 'LP') {
                toast.warn(
                  'Requires High privileges to perform this action. Contact Admin.',
                );
                return;
              }
              onTelnetNodeprimary({ props });
            }}
          >
            <Terminal size={14} className="mr-2" /> Primary controller
          </Item>
        </Submenu>
         */}
        <Item onClick={onIcmpPingNodeprimary}>
          <Wifi size={14} className="mr-2" /> ICMP Ping
        </Item>
        {/* <Submenu label="ICMP Ping">
          <Item onClick={onIcmpPingNodeprimary}>
            <Wifi size={14} className="mr-2" /> Primary Controller
          </Item>
        </Submenu> */}
      </Submenu>

      <Item
        onClick={({ props }) => {
          if (privilegeLevel == 'LP') {
            toast.warn(
              'Requires High privileges to perform this action. Contact Admin.',
            );
            return;
          }
          onDeleteNode({ props });
        }}
      >
        <Trash2 size={14} className="mr-2" /> Delete
      </Item>
      <Item onClick={onViewProperties}>
        <Info size={14} className="mr-2" /> View Properties
      </Item>
    </Menu>

    <Menu id={lan_5022_CONTEXT_MENU_ID}>
      <Submenu label="Edit">        
        <Item onClick={onEditNodeAttributes_5022}><Edit size={14} className="mr-2" />Edit Node Attributes</Item>      
         <Item onClick={onOpenPortNaming}><Edit size={14} className="mr-2" />Port Naming</Item>
         <Item onClick={onOpenPortMapping}><Layers size={14} className="mr-2" />Port Mapping</Item>
      </Submenu>
      {/* <Submenu label="Config"> */}
         {/* <Item onClick={onOpenLanConfig5022}><Edit size={14} className="mr-2" />LAN Configuration 5022</Item>  */}
      {/* <Item onClick={onOpenRstpConfig5022}><Edit size={14} className="mr-2" />RSTP Configuration 5022</Item>  */}
      {/* <Item onClick={onOpenDatetimeConfig}><Edit size={14} className="mr-2" />Date date Configuration 5022</Item> */}

      {/* </Submenu> */}

      <Submenu label="Status">
                 <Item onClick={onOpenEthernetStatus5022}><Layers size={14} className="mr-2" />EthernetStatus_5022</Item>
                  {/* <Item onClick={onOpenEthoptcounterStatus5022}><Layers size={14} className="mr-2" />Eth and Opt Ports Counters Status 5022</Item> */}
                  {/* <Item onClick={onOpenRstpStatus5022}><Layers size={14} className="mr-2" />Rstp Status 5022</Item> */}

      </Submenu>

          {/* <Submenu label="Maintenance">
            <Item
              onClick={async ({ props }) => {
                if (privilegeLevel == 'LP') {
                  toast.warn(
                    'Requires High privileges to perform this action. Contact Admin.',
                  );
                  return;
                }

                // ✅ ADD THIS: LOG SAVE_CONFIG_REQUEST - When user clicks Save Configuration
                try {
                  await axios.post(
                    `${API_BASE_URL}/api/log-activity`,
                    {
                      actionType: 'SAVE_CONFIG_REQUEST',
                      details: JSON.stringify({
                        userName: userName,
                        privilegeLevel: privilegeLevel,
                        timestamp: new Date().toISOString(),
                        message: 'save_config_requested',
                        nodeId: props.nodeId,
                        nodeName: props.nodeData?.name || 'Unknown Node',
                        nodeType: props.nodeData?.device_type || 'Unknown',
                   ip_address: nodeData?.ip_address || 'N/A',
                        action: 'save_configuration',
                      }),
                      username: userName,
                    },
                    {
                      withCredentials: true,
                    },
                  );
                  // logger.info(
                  //   `Save Configuration requested for node ${props.nodeId} by user ${userName}`,
                  // );
                } catch (logError) {
                  console.error('Failed to log save config request:', logError);
                }

                // Execute the actual save configuration
                await maintenanceActions.onSaveConfiguration({ props });
              }}
            >
              <Save size={14} className="mr-2" />
              Save Configuration
            </Item>
            <Item
              onClick={({ props }) => {
                if (privilegeLevel == 'LP') {
                  toast.warn(
                    'Requires High privileges to perform this action. Contact Admin.',
                  );
                  return;
                }
                maintenanceActions.onReset({ props });
              }}
            >
              <RefreshCw size={14} className="mr-2" />
              Reset
            </Item>
          </Submenu> */}

      
      <Submenu label="Tools">
        <Item
        onClick={({ props }) => {
        if (privilegeLevel === "LP") {
        toast.warn('Requires High privileges to perform this action. Contact Admin.');
        return;
        }
        onTelnetNodeprimary({ props }); // single IP
        }}
        >
        <Terminal size={14} className="mr-2" />
        Telnet
        </Item>
        <Item onClick={onIcmpPingNodeprimary}><Wifi size={14} className="mr-2" />ICMP Ping</Item>


      </Submenu>
    <Item onClick={({props}) => 
        {
          if(privilegeLevel == "LP") {
            toast.warn('Requires High privileges to perform this action. Contact Admin.');
            return;
          }
      onDeleteNode({props})}}><Trash2 size={14} className="mr-2" /> Delete</Item>
      <Item onClick={onViewProperties}><Info size={14} className="mr-2" />View Properties  </Item>
    </Menu>



    <Menu id={lan_5040_CONTEXT_MENU_ID}>
      <Submenu label="Edit">
        <Item onClick={onEditNodeAttributes_5022}><Edit size={14} className="mr-2" />Edit Node Attributes 5040</Item>      
         <Item onClick={onOpenPortNaming}><Edit size={14} className="mr-2" /> Port Naming</Item>
          <Item onClick={onOpenPortMapping}>
  <Layers size={14} className="mr-2" />
  Port Mapping
</Item>
      </Submenu>
      {/* <Submenu label="Config"> */}
          {/* <Item onClick={onOpenLanConfig5022}><Edit size={14} className="mr-2" />LAN Configuration 5040</Item>  */}
        {/* <Item onClick={onOpenRstpConfig5022}><Edit size={14} className="mr-2" />RSTP Configuration 5040</Item>  */}
        {/* <Item onClick={onOpenDatetimeConfig}><Edit size={14} className="mr-2" />Date date Configuration 5040</Item> */}

      {/* </Submenu> */}

      <Submenu label="Status">   
        <Item onClick={onOpenEthernetStatus5040}><Layers size={14} className="mr-2" />EthernetStatus 5040</Item>
        {/* <Item onClick={onOpenEthoptcounterStatus5040}><Layers size={14} className="mr-2" />Eth and Opt Ports Counters Status 5040</Item> */}
        {/* <Item onClick={onOpenRstpStatus5040}><Layers size={14} className="mr-2" />Rstp Status 5040</Item> */}


      </Submenu>

          {/* <Submenu label="Maintenance">
            <Item
              onClick={async ({ props }) => {
                if (privilegeLevel == 'LP') {
                  toast.warn(
                    'Requires High privileges to perform this action. Contact Admin.',
                  );
                  return;
                }

                // ✅ ADD THIS: LOG SAVE_CONFIG_REQUEST - When user clicks Save Configuration
                try {
                  await axios.post(
                    `${API_BASE_URL}/api/log-activity`,
                    {
                      actionType: 'SAVE_CONFIG_REQUEST',
                      details: JSON.stringify({
                        userName: userName,
                        privilegeLevel: privilegeLevel,
                        timestamp: new Date().toISOString(),
                        message: 'save_config_requested',
                        nodeId: props.nodeId,
                        nodeName: props.nodeData?.name || 'Unknown Node',
                        nodeType: props.nodeData?.device_type || 'Unknown',
                        ip_address: nodeData?.ip_address || 'N/A',
                        action: 'save_configuration',
                      }),
                      username: userName,
                    },
                    {
                      withCredentials: true,
                    },
                  );
                  // logger.info(
                  //   `Save Configuration requested for node ${props.nodeId} by user ${userName}`,
                  // );
                } catch (logError) {
                  console.error('Failed to log save config request:', logError);
                }

                // Execute the actual save configuration
                await maintenanceActions.onSaveConfiguration({ props });
              }}
            >
              <Save size={14} className="mr-2" />
              Save Configuration
            </Item>
            <Item
              onClick={({ props }) => {
                if (privilegeLevel == 'LP') {
                  toast.warn(
                    'Requires High privileges to perform this action. Contact Admin.',
                  );
                  return;
                }
                maintenanceActions.onReset({ props });
              }}
            >
              <RefreshCw size={14} className="mr-2" />
              Reset
            </Item>
          </Submenu> */}

      
      <Submenu label="Tools">

        <Item
        onClick={({ props }) => {
        if (privilegeLevel === "LP") {
        toast.warn('Requires High privileges to perform this action. Contact Admin.');
        return;
        }
        onTelnetNodeprimary({ props }); // single IP
        }}
        >
        <Terminal size={14} className="mr-2" />
        Telnet
        </Item>
        <Item onClick={onIcmpPingNodeprimary}><Wifi size={14} className="mr-2" />ICMP Ping</Item>
        

      </Submenu>
    <Item onClick={({props}) => 
        {
          if(privilegeLevel == "LP") {
            toast.warn('Requires High privileges to perform this action. Contact Admin.');
            return;
          }
      onDeleteNode({props})}}><Trash2 size={14} className="mr-2" /> Delete</Item>
      <Item onClick={onViewProperties}><Info size={14} className="mr-2" />View Properties  </Item>
    </Menu>

    <Menu id={lan_5080_CONTEXT_MENU_ID}>
    <Submenu label="Edit">
      <Item onClick={onEditNodeAttributes_5022}><Edit size={14} className="mr-2" />Edit Node Attributes 5080</Item>   
      <Item onClick={onOpenPortNaming}><Edit size={14} className="mr-2" />Port Naming</Item>
       <Item onClick={onOpenPortMapping}>
  <Layers size={14} className="mr-2" />
  Port Mapping
</Item>
    </Submenu>
    {/* <Submenu label="Config"> */}
      {/* <Item onClick={onOpenLanConfig5022}><Edit size={14} className="mr-2" />LAN Configuration _5080</Item>  */}
      {/* <Item onClick={onOpenRstpConfig5022}><Edit size={14} className="mr-2" />RSTP Configuration _5080</Item>  */}
      {/* <Item onClick={onOpenDatetimeConfig}><Edit size={14} className="mr-2" />Date date Configuration 5040</Item> */}

    {/* </Submenu> */}

    <Submenu label="Status">   
      <Item onClick={onOpenEthernetStatus5080}><Layers size={14} className="mr-2" />EthernetStatus_5080</Item>  
        {/* <Item onClick={onOpenEthoptcounterStatus5080}><Layers size={14} className="mr-2" />Eth and Opt Ports Counters Status 5080</Item> */}
        {/* <Item onClick={onOpenRstpStatus5080}><Layers size={14} className="mr-2" />Rstp Status 5080</Item>   */}

    </Submenu>

        {/* <Submenu label="Maintenance">
          <Item
            onClick={async ({ props }) => {
              if (privilegeLevel == 'LP') {
                toast.warn(
                  'Requires High privileges to perform this action. Contact Admin.',
                );
                return;
              }

              // ✅ ADD THIS: LOG SAVE_CONFIG_REQUEST - When user clicks Save Configuration
              try {
                await axios.post(
                  `${API_BASE_URL}/api/log-activity`,
                  {
                    actionType: 'SAVE_CONFIG_REQUEST',
                    details: JSON.stringify({
                      userName: userName,
                      privilegeLevel: privilegeLevel,
                      timestamp: new Date().toISOString(),
                      message: 'save_config_requested',
                      nodeId: props.nodeId,
                      nodeName: props.nodeData?.name || 'Unknown Node',
                      nodeType: props.nodeData?.device_type || 'Unknown',
                    ip_address: nodeData?.ip_address || 'N/A',
                      action: 'save_configuration',
                    }),
                    username: userName,
                  },
                  {
                    withCredentials: true,
                  },
                );
                // logger.info(
                //   `Save Configuration requested for node ${props.nodeId} by user ${userName}`,
                // );
              } catch (logError) {
                console.error('Failed to log save config request:', logError);
              }

              // Execute the actual save configuration
              await maintenanceActions.onSaveConfiguration({ props });
            }}
          >
            <Save size={14} className="mr-2" />
            Save Configuration
          </Item>
          <Item
            onClick={({ props }) => {
              if (privilegeLevel == 'LP') {
                toast.warn(
                  'Requires High privileges to perform this action. Contact Admin.',
                );
                return;
              }
              maintenanceActions.onReset({ props });
            }}
          >
            <RefreshCw size={14} className="mr-2" />
            Reset
          </Item>
        </Submenu> */}


    <Submenu label="Tools">
      {/* <Item onClick={onIcmpPingNodeprimary}><Wifi size={14} className="mr-2" />ICMP Ping</Item> */}
      {/* <Submenu label="Telnet">
        <Item  onClick={({props}) => 
          {
            if(privilegeLevel == "LP") {
              toast.warn('Requires High privileges to perform this action. Contact Admin.');
              return;
            }
        onTelnetNodeprimary({props})}}
        ><Terminal size={14} className="mr-2" /> Primary controller</Item>
        <Item
        onClick={({props}) => 
          {
            if(privilegeLevel == "LP") {
              toast.warn('Requires High privileges to perform this action. Contact Admin.');
              return;
            }
        onTelnetNodesecondary({props})}}
        ><Terminal size={14} className="mr-2" /> Secondary controller</Item>
      </Submenu> */}
    <Item
      onClick={({ props }) => {
        if (privilegeLevel === "LP") {
          toast.warn('Requires High privileges to perform this action. Contact Admin.');
          return;
        }
        onTelnetNodeprimary({ props }); // single IP
      }}
    >
      <Terminal size={14} className="mr-2" />
      Telnet
    </Item>

        <Item onClick={onIcmpPingNodeprimary}><Wifi size={14} className="mr-2" />ICMP Ping</Item>
      {/* <Submenu label="ICMP Ping">
        <Item onClick={onIcmpPingNodeprimary}><Wifi size={14} className="mr-2" />Primary Controller</Item>
        <Item onClick={onIcmpPingNodesecondary}><Wifi size={14} className="mr-2" />Secondary controller</Item>
      </Submenu> */}

    </Submenu>
    <Item onClick={({props}) => 
      {
        if(privilegeLevel == "LP") {
          toast.warn('Requires High privileges to perform this action. Contact Admin.');
          return;
        }
    onDeleteNode({props})}}><Trash2 size={14} className="mr-2" /> Delete</Item>
    <Item onClick={onViewProperties}><Info size={14} className="mr-2" />View Properties  </Item>
    </Menu>

    <Menu id={PANE_CONTEXT_MENU_ID}>
    <Item
    onClick={() => {
      if (privilegeLevel === 'LP') {
        toast.warn('Requires High privileges to perform this action. Contact Admin.');
        return;
      }
      onCreateNodeType('');
    }}
    >
    <PlusCircle size={14} className="mr-2" />
    <HardDrive size={14} className="mr-2" />
    Create Node
    </Item>


    </Menu>
      


      {/* Render multiple EditNodeModal instances */}
      {editingNodes.map((editingNode, index) => (
        <EditNodeModal
          key={editingNode.id}
          showEditModal={true}
          closeEditModal={() => closeEditModal(editingNode.id)}
          editingNode={editingNode}
          setEditingNode={(updatedNode) =>
            setEditingNodes((prev) =>
              prev.map((node) =>
                node.id === editingNode.id ? { ...node, ...updatedNode } : node
              )
            )
          }
          updateNode={updateNode}
          editNodeModalRef={(el) => (editNodeModalRefs.current[editingNode.id] = el)}
          style={{ transform: `translate(${index * 20}px, ${index * 20}px)` }}
        />
      ))}

      {/* Render multiple EditNodeAttributesFUServer instances */}
      {/* {fuServerNodes.map((nodeData, index) => (
        <EditNodeAttributesFUServer
          key={nodeData.id}
          showModal={true}
          closeModal={() => closeFUServerModal(nodeData.id)}
          nodeData={nodeData}
          setNodeData={(updatedData) =>
            setFUServerNodes((prev) =>
              prev.map((node) =>
                node.id === nodeData.id ? { ...node, ...updatedData } : node
              )
            )
          }
          modalRef={(el) => (fuServerModalRefs.current[nodeData.id] = el)}
          style={{ transform: `translate(${index * 20}px, ${index * 20}px)` }}            

        />
      ))} */}

{/* Render multiple EditNodeAttributesFUServer instances */}
      {attributesNodes.map((nodeData, index) => (
        <EditNodeAttributes
          key={nodeData.id}
          showModal={true}
          closeModal={() => closeNodeModal(nodeData.id)}
          nodeData={nodeData}
          setNodeData={(updatedData) =>
            setAttributesNodes((prev) =>
              prev.map((node) =>
                node.id === nodeData.id ? { ...node, ...updatedData } : node
              )
            )
          }
          modalRef={(el) => (attributesNodesModalRefs.current[nodeData.id] = el)}
          style={{ transform: `translate(${index * 20}px, ${index * 20}px)` }}
              // socket={socket} // Pass socket

        />
      ))}



      {lanconfig.map((nodeData, index) => (
        <Lanconfig
          key={nodeData.id}
          showModal={true}
          closeModal={() => closeLanModal(nodeData.id)}
          nodeData={nodeData}
          setNodeData={(updatedData) =>
            setLanconfig((prev) =>
              prev.map((node) =>
                node.id === nodeData.id ? { ...node, ...updatedData } : node
              )
            )
          }
          modalRef={(el) => (lanconfigsModalRefs.current[nodeData.id] = el)}
          style={{ transform: `translate(${index * 20}px, ${index * 20}px)` }}
              // socket={socket} // Pass socket

        />
      ))}

      {portNamingNodes.map((nodeData, index) => (
  <PortNaming
    key={nodeData.id}
    showModal={true}
    nodeData={nodeData}
    portCount={nodeData.portCount}
    closeModal={() =>
      setPortNamingNodes((prev) =>
        prev.filter((node) => node.id !== nodeData.id)
      )
    }
    style={{
      transform: `translate(${index * 20}px, ${index * 20}px)`
    }}
  />
))}


  {rstpconfig5022.map((nodeData, index) => (
        <Rstpconfig_5022
          key={nodeData.id}
          isOpen={true}
          onClose={() => closeNoderstpModal(nodeData.id)}
          nodeData={nodeData}
          setNodeData={(updatedData) =>
            setRstpconfig5022((prev) =>
              prev.map((node) =>
                node.id === nodeData.id ? { ...node, ...updatedData } : node
              )
            )
          }
          modalRef={(el) => (rstpconfigModalRefs.current[nodeData.id] = el)}
          style={{ transform: `translate(${index * 20}px, ${index * 20}px)` }}
              // socket={socket} // Pass socket

        />
      ))}




 {/* <Rstpconfig_5022
  isOpen={rstpconfig5022}
  onClose={() => {
    setRstpconfig5022(false);
    setRstpconfig5022(null);
  }}
  nodeId={rstpconfig5022?.id}
  nodeData={rstpconfig5022?.data}
/>  */}

{/* <Datetimeconfig
  isOpen={datetimeconfig}
  onClose={() => {
    setDatetimeconfig(false);
    setDatetimeconfig(null);
  }}
  nodeId={datetimeconfig?.id}
  nodeData={datetimeconfig?.data}
/>  */}



{datetimeNodes.map((nodeData, index) => (
        <Datetimeconfig
          key={nodeData.id}
          showModal={true}
          closeModal={() => closeDateNodeModal(nodeData.id)}
          nodeData={nodeData}
          setNodeData={(updatedData) =>
            setDatetimeconfig((prev) =>
              prev.map((node) =>
                node.id === nodeData.id ? { ...node, ...updatedData } : node
              )
            )
          }
          modalRef={(el) => (datetimeNodesModalRefs.current[nodeData.id] = el)}
          style={{ transform: `translate(${index * 20}px, ${index * 20}px)` }}
              // socket={socket} // Pass socket

        />
      ))}



      {/* Render multiple EditNodeAttributesCUServer instances */}
      {/* {cuNodes.map((nodeData, index) => (
        <EditNodeAttributesCUServer
          key={nodeData.id}
          showModal={true}
          closeModal={() => closeCUModal(nodeData.id)}
          nodeData={nodeData}
          setNodeData={(updatedData) =>
            setFUServerNodes((prev) =>
              prev.map((node) =>
                node.id === nodeData.id ? { ...node, ...updatedData } : node
              )
            )
          }
          modalRef={(el) => (cuModalRefs.current[nodeData.id] = el)}
          style={{ transform: `translate(${index * 20}px, ${index * 20}px)` }}
        />
      ))} */}

      {/* Render multiple EditNodeAttributesFUClient instances */}
      {/* {fuClientNodes.map((nodeData, index) => (
        <EditNodeAttributesFUClient
          key={nodeData.id}
          showModal={true}
          closeModal={() => closeFUClientModal(nodeData.id)}
          nodeData={nodeData}
          setNodeData={(updatedData) =>
            setFUClientNodes((prev) =>
              prev.map((node) =>
                node.id === nodeData.id ? { ...node, ...updatedData } : node
              )
            )
          }
          modalRef={(el) => (fuClientModalRefs.current[nodeData.id] = el)}
          style={{ transform: `translate(${index * 20}px, ${index * 20}px)` }}
        />
      ))} */}

      <CreateDeviceModal
        showModal={showCreateModal}
        closeModal={closeCreateModal}
        handleCreateNode={createNewNode}
        createDeviceModalRef={createDeviceModalRef}
        deviceType={preselectedDeviceType}
      />
      {deleteModal}

      <ViewPropertiesSidebar
        selectedNode={selectedNode}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      <ToolsSidebar
        isOpen={isToolsSidebarOpen}
        onClose={() => setIsToolsSidebarOpen(false)}
        toolType={activeTool}
        selectedNodeIp={selectedNodeIp}
      />
      {maintenanceModals}
    </div>
  );
});

export default MainPanel;
