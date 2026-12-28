import React, { useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import Draggable from 'react-draggable';
import { API_BASE_URL } from '../config';
import usePingCheck from './usePingCheck';
import io from 'socket.io-client';


// Confirmation Modal for Save Configuration
const SaveConfirmationModal = ({ showModal, closeModal, onConfirm, nodeName, nodeId,  userName,
  privilegeLevel, nodeData}) => {
  const modalRef = useRef(null);

  if (!showModal) return null;

  return (
    <div
      className="fixed inset-0 bg-transparent bg-opacity-10 flex items-center justify-center z-50 animate-in fade-in duration-200"
      onClick={closeModal}
    >
      <Draggable handle=".modal-header" cancel=".modal-body" bounds="body" nodeRef={modalRef}>
        <div
          ref={modalRef}
          className="bg-white rounded-lg p-4 w-11/12 sm:w-full sm:max-w-sm shadow-lg border border-gray-200"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          aria-describedby="modal-description"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-header cursor-move">
            <h3 id="modal-title" className="text-base font-semibold text-gray-900">
              Confirm Save Configuration
            </h3>
          </div>
          <div className="modal-body mt-2" id="modal-description">
            <p className="text-sm text-gray-500">
              Are you sure you want to save the configuration for node{' '}
              <strong className="font-medium text-gray-700">{nodeName || nodeId}</strong>?
            </p>
          </div>
          <div className="mt-4 flex justify-end space-x-2">
            <button
              onClick={closeModal}
              className="cursor-pointer px-3 py-1 text-sm font-medium text-gray-800 bg-gray-200 border border-gray-300 rounded-md hover:bg-gray-300 focus:ring-2 focus:ring-gray-500 focus-visible:ring-2 focus-visible:ring-gray-500 transition-colors duration-150"
              aria-label="Cancel confirmation"
              title="Cancel"
            >
              Cancel
            </button>
            <button
              onClick={onConfirm}
              className="cursor-pointer px-3 py-1 text-sm font-medium text-white bg-blue-600 border border-blue-600 rounded-md hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500 transition-colors duration-150"
              aria-label="Confirm action"
              title="Confirm"
            >
              Confirm
            </button>
          </div>
        </div>
      </Draggable>
    </div>
  );
};

// Confirmation Modal for Reset (Styled like SaveConfirmationModal)
const ResetConfirmationModal = ({ showModal, closeModal, onConfirm, nodeName, nodeId,   userName,
  privilegeLevel, nodeData }) => {
  const modalRef = useRef(null);

  if (!showModal) return null;

  return (
    <div
      className="fixed inset-0 bg-transparent bg-opacity-10 flex items-center justify-center z-50 animate-in fade-in duration-200"
      onClick={closeModal}
    >
      <Draggable handle=".modal-header" cancel=".modal-body" bounds="body" nodeRef={modalRef}>
        <div
          ref={modalRef}
          className="bg-white rounded-lg p-4 w-11/12 sm:w-full sm:max-w-sm shadow-lg border border-gray-200"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          aria-describedby="modal-description"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-header cursor-move">
            <h3 id="modal-title" className="text-base font-semibold text-gray-900">
              Confirm System Reset
            </h3>
          </div>
          <div className="modal-body mt-2" id="modal-description">
            <p className="text-sm text-gray-500">
              Are you sure you want to reset the node{' '}
              <strong className="font-medium text-gray-700">{nodeName || nodeId}</strong>? This action cannot be undone.
            </p>
          </div>
          <div className="mt-4 flex justify-end space-x-2">
            <button
              onClick={closeModal}
              className="px-3 py-1 text-sm font-medium text-gray-800 bg-gray-200 border border-gray-300 rounded-md hover:bg-gray-300 focus:ring-2 focus:ring-gray-500 focus-visible:ring-2 focus-visible:ring-gray-500 transition-colors duration-150"
              aria-label="Cancel confirmation"
              title="Cancel"
            >
              Cancel
            </button>
                 <button
              onClick={onConfirm}
              className="cursor-pointer px-3 py-1 text-sm font-medium text-white bg-blue-600 border border-blue-600 rounded-md hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500 transition-colors duration-150"
              aria-label="Confirm action"
              title="Confirm"
            >
              Confirm
            </button>
          </div>
        </div>
      </Draggable>
    </div>
  );
};

const LoadDefaultConfirmationModal = ({ showModal, closeModal, onConfirm, nodeName, nodeId, userName, privilegeLevel, nodeData }) => {
  const modalRef = useRef(null);

  if (!showModal) return null;

  return (
    <div
      className="fixed inset-0 bg-transparent bg-opacity-10 flex items-center justify-center z-50 animate-in fade-in duration-200"
      onClick={closeModal}
    >
      <Draggable handle=".modal-header" cancel=".modal-body" bounds="body" nodeRef={modalRef}>
        <div
          ref={modalRef}
          className="bg-white rounded-lg p-4 w-11/12 sm:w-full sm:max-w-sm shadow-lg border border-gray-200"
          role="dialog"
          aria-modal="true"
          aria-labelledby="load-default-modal-title"
          aria-describedby="load-default-modal-description"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="modal-header cursor-move">
            <h3 id="load-default-modal-title" className="text-base font-semibold text-gray-900">
              Confirm Load Default
            </h3>
          </div>
          <div className="modal-body mt-2" id="load-default-modal-description">
            <p className="text-sm text-gray-500">
              Are you sure you want to load default configuration for node{' '}
              <strong className="font-medium text-gray-700">{nodeName || nodeId}</strong>? This will overwrite current settings.
            </p>
          </div>
          <div className="mt-4 flex justify-end space-x-2">
            <button
              onClick={closeModal}
              className="px-3 py-1 text-sm font-medium text-gray-800 bg-gray-200 border border-gray-300 rounded-md hover:bg-gray-300 focus:ring-2 focus:ring-gray-500 focus-visible:ring-2 focus-visible:ring-gray-500 transition-colors duration-150"
              aria-label="Cancel load default"
              title="Cancel"
            >
              Cancel
            </button>
            <button
              onClick={onConfirm}
              className="cursor-pointer px-3 py-1 text-sm font-medium text-white bg-amber-500 border border-amber-500 rounded-md hover:bg-amber-600 focus:ring-2 focus:ring-amber-400 focus-visible:ring-2 focus-visible:ring-amber-400 transition-colors duration-150"
              aria-label="Confirm load default"
              title="Confirm"
            >
              Confirm
            </button>
          </div>
        </div>
      </Draggable>
    </div>
  );
};


const NodeMaintenanceActions = ({ userName, privilegeLevel }) => {
  const [socket, setSocket] = useState(null);
  const [showSaveConfirmationModal, setShowSaveConfirmationModal] = useState(false);
  const [showResetConfirmationModal, setShowResetConfirmationModal] = useState(false);
  const [showLoadDefaultConfirmationModal, setShowLoadDefaultConfirmationModal] = useState(false);
  const [savingNode, setSavingNode] = useState(null);
  const [resettingNode, setResettingNode] = useState(null);
  const [loaddefaultingNode, setLoadDefaultingNode] = useState(null);
  // const { checkIps, pingStatus } = usePingCheck(socket);

  const closeSaveConfirmationModal = useCallback(() => {
    setShowSaveConfirmationModal(false);
    setSavingNode(null);
  }, []);

  const closeResetConfirmationModal = useCallback(() => {
    setShowResetConfirmationModal(false);
    setResettingNode(null);
  }, []);

  const closeLoadDefaultConfirmationModal = useCallback(() => {
    setShowLoadDefaultConfirmationModal(false);
    setLoadDefaultingNode(null);
  }, []);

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
  const { checkIps, pingStatus } = usePingCheck(socket);



  // const handleSaveConfirmation = useCallback(
  //   async () => {
  //     if (!savingNode) return;

  //     const { nodeId, nodeData } = savingNode;
  //     const { primary_ip, secondary_ip, community, device_type, name } = nodeData;

  //     if (!primary_ip || !secondary_ip) {
  //       toast.error('Both primary and secondary IPs are required.');
  //       closeSaveConfirmationModal();
  //       return;
  //     }
  //     if (!community) {
  //       toast.error('Community string is missing.');
  //       closeSaveConfirmationModal();
  //       return;
  //     }

  //     try {
  //       // Mandatory ping checks
  //       // const isPrimaryReachable = await checkPingStatus(primary_ip);
  //       // if (!isPrimaryReachable) {
  //       //   toast.error(`Primary IP ${primary_ip} is not reachable.`);
  //       //   closeSaveConfirmationModal();
  //       //   return;
  //       // }
  //       // const isSecondaryReachable = await checkPingStatus(secondary_ip);
  //       // if (!isSecondaryReachable) {
  //       //   toast.error(`Secondary IP ${secondary_ip} is not reachable.`);

  //       // }

  //           const isPrimaryReachable = await checkIps(nodeData.primary_ip);
  //           if (!isPrimaryReachable) {
  //                toast.error(`Primary IP ${primary_ip} is not reachable.`);
  //                closeSaveConfirmationModal();
  //             return;
  //           }
  //           const isSecReachable = await checkIps(nodeData.secondary_ip);
  //           if (!isSecReachable) {
  //                toast.error(`Secondary IP ${secondary_ip} is not reachable.`);
  //                closeSaveConfirmationModal();
  //             return;
  //           }

  //       const operations = [
  //         { oidKey: 'saveConfiguration', value: 1, type: 'integer' },
  //       ];

  //       // Primary SNMP SET
  //       let primarySuccess = false;
  //       try {
  //         const primaryResponse = await axios.post(
  //           `${API_BASE_URL}/api/snmp/set`,
  //           {
  //             ip: primary_ip,
  //             community,
  //             operations,
  //             deviceType: device_type,
  //             category: 'station_info',
  //           },
  //           { withCredentials: true }
  //         );


  //         if (
  //           !primaryResponse.data.error &&
  //           (!primaryResponse.data.failedOids || primaryResponse.data.failedOids.length === 0)
  //         ) {
  //           primarySuccess = true;
  //         } else {
  //           const errorMsg = primaryResponse.data.error || 'Primary SNMP SET failed.';
  //           toast.error(errorMsg);
  //           closeSaveConfirmationModal();
  //           return;
  //         }
  //       } catch (error) {

  //         throw error;
  //       }

  //       // Secondary SNMP SET
  //       let secondarySuccess = false;
  //       try {
  //         const secondaryResponse = await axios.post(
  //           `${API_BASE_URL}/api/snmp/set`,
  //           {
  //             ip: secondary_ip,
  //             community,
  //             operations,
  //             deviceType: device_type,
  //             category: 'station_info',
  //           },
  //           { withCredentials: true }
  //         );



  //         if (
  //           !secondaryResponse.data.error &&
  //           (!secondaryResponse.data.failedOids || secondaryResponse.data.failedOids.length === 0)
  //         ) {
  //           secondarySuccess = true;
  //         } else {
  //           const errorMsg = secondaryResponse.data.error || 'Secondary SNMP SET failed.';
  //           toast.warn(errorMsg);
  //         }
  //       } catch (error) {

  //         console.warn(`Secondary SNMP SET error: ${error.message}`);
  //       }

  //       if (primarySuccess && secondarySuccess) {
  //         toast.success(`Configuration saved successfully for node ${name || nodeId}.`);
  //       } else if (primarySuccess) {
  //         toast.warn(`Configuration saved for primary IP only for node ${name || nodeId}.`);
  //       }

  //       closeSaveConfirmationModal();
  //     } catch (error) {
  //       const errorMessage = error.response?.data?.error || error.message;
  //       if (errorMessage.includes('timed out')) {
  //         toast.error('Failed to save configuration: Device request timed out.');
  //       } else if (errorMessage.includes('not reachable')) {
  //         toast.error('Failed to save configuration: Device is not reachable.');
  //       } else {
  //         toast.error(`Failed to save configuration: ${errorMessage}`);
  //       }
  //       closeSaveConfirmationModal();
  //     }
  //   },
  //   [savingNode ]
  // );

  const handleSaveConfirmation = useCallback(
    async () => {
      if (!savingNode) return;

      const { nodeId, nodeData } = savingNode;
      const { ip_address, community, device_type, name } = nodeData;

      if (!ip_address) {
        toast.error('IP address is required.');
        closeSaveConfirmationModal();
        return;
      }

      if (!community) {
        toast.error('Community string is missing.');
        closeSaveConfirmationModal();
        return;
      }

      try {
        // Check IP reachability
        const isReachable = await checkIps(ip_address);

        if (!isReachable) {
          toast.error(`IP address ${ip_address} is not reachable.`);
          closeSaveConfirmationModal();
          return;
        }

        const operations = [
          {
            oidKey: 'saveConfiguration',
            value: 1,
            type: 'integer',
          },
        ];

        console.log("nodeData ....",nodeData);
        console.log("community...",community);
        console.log("operations",operations);
        console.log("device_type",device_type);

        // SNMP SET
        try {
          const response = await axios.post(
            `${API_BASE_URL}/api/snmp/set`,
            {
              ip: ip_address,
              community,
              operations,
              deviceType: nodeData.device_model,
              category: 'station_info',
            },
            { withCredentials: true }
          );

          if (
            !response.data.error &&
            (!response.data.failedOids ||
              response.data.failedOids.length === 0)
          ) {
            toast.success(
              `Configuration saved successfully for node ${
                name || nodeId
              }.`
            );
          } else {
            const errorMsg =
              response.data.error || 'SNMP SET failed.';

            toast.error(errorMsg);
          }
        } catch (error) {
          throw error;
        }

        closeSaveConfirmationModal();
      } catch (error) {
        const errorMessage =
          error.response?.data?.error || error.message;

        if (errorMessage?.includes('timed out')) {
          toast.error(
            'Failed to save configuration: Device request timed out.'
          );
        } else if (errorMessage?.includes('not reachable')) {
          toast.error(
            'Failed to save configuration: Device is not reachable.'
          );
        } else {
          toast.error(
            `Failed to save configuration: ${errorMessage}`
          );
        }

        closeSaveConfirmationModal();
      }
    },
    [savingNode]
  );

  // const handleResetConfirmation = useCallback(
  //   async () => {
  //     if (!resettingNode) return;

  //     const { nodeId, nodeData } = resettingNode;
  //     const { primary_ip, secondary_ip, community, device_type, name } = nodeData;

  //     if (!primary_ip || !secondary_ip) {
  //       toast.error('Both primary and secondary IPs are required.');
  //       closeResetConfirmationModal();
  //       return;
  //     }
  //     if (!community) {
  //       toast.error('Community string is missing.');
  //       closeResetConfirmationModal();
  //       return;
  //     }

  //     try {
  //       // Mandatory ping checks
  //       // const isPrimaryReachable = await checkPingStatus(primary_ip);
  //       // if (!isPrimaryReachable) {
  //       //   toast.error(`Primary IP ${primary_ip} is not reachable.`);
  //       //   closeResetConfirmationModal();
  //       //   return;
  //       // }
  //       // const isSecondaryReachable = await checkPingStatus(secondary_ip);
  //       // if (!isSecondaryReachable) {
  //       //   toast.error(`Secondary IP ${secondary_ip} is not reachable.`);
  //       //   closeResetConfirmationModal();
  //       //   return;
  //       // }

  //                   const isPrimaryReachable = await checkIps(nodeData.primary_ip);
  //           if (!isPrimaryReachable) {
  //                toast.error(`Primary IP ${primary_ip} is not reachable.`);
  //                closeResetConfirmationModal();
  //             return;
  //           }
  //           const isSecReachable = await checkIps(nodeData.secondary_ip);
  //           if (!isSecReachable) {
  //                toast.error(`Secondary IP ${secondary_ip} is not reachable.`);
  //                closeResetConfirmationModal();
  //             return;
  //           }
  //       const operations = [
  //         { oidKey: 'systemReboot', value: 1, type: 'integer' },
  //       ];

  //       // Primary SNMP SET
  //       let primarySuccess = false;
  //       try {
  //         const primaryResponse = await axios.post(
  //           `${API_BASE_URL}/api/snmp/set`,
  //           {
  //             ip: primary_ip,
  //             community,
  //             operations,
  //             deviceType: device_type,
  //             category: 'station_info',
  //           },
  //           { withCredentials: true }
  //         );



  //         if (
  //           !primaryResponse.data.error &&
  //           (!primaryResponse.data.failedOids || primaryResponse.data.failedOids.length === 0)
  //         ) {
  //           primarySuccess = true;
  //         } else {
  //           const errorMsg = primaryResponse.data.error || 'Primary SNMP SET for reset failed.';
  //           toast.error(errorMsg);
  //           closeResetConfirmationModal();
  //           return;
  //         }
  //       } catch (error) {

  //         throw error;
  //       }

  //       // Secondary SNMP SET
  //       let secondarySuccess = false;
  //       try {
  //         const secondaryResponse = await axios.post(
  //           `${API_BASE_URL}/api/snmp/set`,
  //           {
  //             ip: secondary_ip,
  //             community,
  //             operations,
  //             deviceType: device_type,
  //             category: 'station_info',
  //           },
  //           { withCredentials: true }
  //         );



  //         if (
  //           !secondaryResponse.data.error &&
  //           (!secondaryResponse.data.failedOids || secondaryResponse.data.failedOids.length === 0)
  //         ) {
  //           secondarySuccess = true;
  //         } else {
  //           const errorMsg = secondaryResponse.data.error || 'Secondary SNMP SET for reset failed.';
  //           toast.warn(errorMsg);
  //         }
  //       } catch (error) {

  //         console.warn(`Secondary SNMP SET error: ${error.message}`);
  //       }

  //       if (primarySuccess && secondarySuccess) {
  //         toast.success(`System reset successfully for node ${name || nodeId}.`);
  //       } else if (primarySuccess) {
  //         toast.warn(`System reset for primary IP only for node ${name || nodeId}.`);
  //       }

  //       closeResetConfirmationModal();
  //     } catch (error) {
  //       const errorMessage = error.response?.data?.error || error.message;
  //       if (errorMessage.includes('timed out')) {
  //         toast.error('Failed to reset system: Device request timed out.');
  //       } else if (errorMessage.includes('not reachable')) {
  //         toast.error('Failed to reset system: Device is not reachable.');
  //       } else {
  //         toast.error(`Failed to reset system: ${errorMessage}`);
  //       }
  //       closeResetConfirmationModal();
  //     }
  //   },
  //   [resettingNode]
  // );

const handleResetConfirmation = useCallback(
  async () => {
    if (!resettingNode) return;

    const { nodeId, nodeData } = resettingNode;
    const { ip_address, community, name } = nodeData;

    if (!ip_address) {
      toast.error('IP address is required.');
      closeResetConfirmationModal();
      return;
    }

    if (!community) {
      toast.error('Community string is missing.');
      closeResetConfirmationModal();
      return;
    }

    try {
      // 1. Check reachability
      const isReachable = await checkIps(ip_address);
      if (!isReachable) {
        toast.error(`IP address ${ip_address} is not reachable.`);
        closeResetConfirmationModal();
        return; // no log
      }

      const operations = [
        { oidKey: 'systemReboot', value: 1, type: 'integer' },
      ];

      // 2. SNMP SET
      const response = await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ip: ip_address,
          community,
          operations,
          deviceType: nodeData.device_model,
          category: 'station_info',
        },
        { withCredentials: true }
      );

      // 3. Check SNMP result
      // if (
      //   response.data.error ||
      //   (response.data.failedOids && response.data.failedOids.length > 0)
      // ) {
      //   toast.error(response.data.error || 'SNMP SET for system reset failed.');
      //   closeResetConfirmationModal();
      //   return; // no log
      // }
       toast.success('Device reset command sent successfully.');
      //closeResetConfirmationModal();
      //return;

      // 4. SUCCESS → log only now
      try {
        const istTime = new Date().toLocaleString('en-IN', {
          timeZone: 'Asia/Kolkata',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        });

        await axios.post(
          `${API_BASE_URL}/api/log-activity`,
          {
            actionType: 'RESET_Node',
            details: JSON.stringify({
              userName: userName,
              privilegeLevel: privilegeLevel,
              nodeId: nodeId,
              nodeName: name || nodeId || 'Unknown Node',
              nodeType: nodeData?.device_type || 'Unknown',
              ip_address: ip_address || 'N/A',
              device_model: nodeData?.device_model || 'N/A',
              timestamp: istTime,
              message: 'reset_node_confirmed',
            }),
            username: userName,
          },
          { withCredentials: true }
        );
      } catch (logErr) {
        console.error('Failed to log RESET_Node:', logErr);
        // do not fail the whole reset if only logging fails
      }

      // toast.success(`System reset successfully for node ${name || nodeId}.`);
      // closeResetConfirmationModal();
    } catch (error) {
      const errorMessage = error.response?.data?.error || error.message;
      //console.log('Reset confirmation error:', errorMessage);
      // if (errorMessage?.includes('timed out')) {
      //   toast.error('Failed to reset system: Device request timed out.');
      // } else if (errorMessage?.includes('not reachable')) {
      //   toast.error('Failed to reset system: Device is not reachable.');
      // } else {
      //   toast.error(`Failed to reset system: ${errorMessage}`);
      // }
      toast.success('Device reset command sent successfully.');

      closeResetConfirmationModal();
       return;// no log on failure
    }
      closeResetConfirmationModal();

  },
  [resettingNode, userName, privilegeLevel, checkIps, closeResetConfirmationModal]
);

 const handleLoadDefaultConfirmation = useCallback(
  async () => {
    if (!loaddefaultingNode) return;

    const { nodeId, nodeData } = loaddefaultingNode;
    const { ip_address, community, name } = nodeData;

    if (!ip_address) {
      toast.error('IP address is required.');
      closeLoadDefaultConfirmationModal();
      return;
    }

    if (!community) {
      toast.error('Community string is missing.');
      closeLoadDefaultConfirmationModal();
      return;
    }

    try {
      // 1. Check reachability
      const isReachable = await checkIps(ip_address);
      if (!isReachable) {
        toast.error(`IP address ${ip_address} is not reachable.`);
        closeLoadDefaultConfirmationModal();
        return;
      }

      const operations = [
        { oidKey: 'loadDefaultConfiguration', value: 1, type: 'integer' }, // ← change oidKey to whatever your SNMP key is
      ];

      // 2. SNMP SET
      const response = await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ip: ip_address,
          community,
          operations,
          deviceType: nodeData.device_model,
          category: 'station_info',
        },
        { withCredentials: true }
      );

      toast.success('Load default command sent successfully.');

      // 3. SUCCESS → log
      try {
        const istTime = new Date().toLocaleString('en-IN', {
          timeZone: 'Asia/Kolkata',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        });

        await axios.post(
          `${API_BASE_URL}/api/log-activity`,
          {
            actionType: 'LOAD_DEFAULT_Node',
            details: JSON.stringify({
              userName: userName,
              privilegeLevel: privilegeLevel,
              nodeId: nodeId,
              nodeName: name || nodeId || 'Unknown Node',
              nodeType: nodeData?.device_type || 'Unknown',
              ip_address: ip_address || 'N/A',
              device_model: nodeData?.device_model || 'N/A',
              timestamp: istTime,
              message: 'load_default_node_confirmed',
            }),
            username: userName,
          },
          { withCredentials: true }
        );
      } catch (logErr) {
        console.error('Failed to log LOAD_DEFAULT_Node:', logErr);
        // do not fail the whole operation if only logging fails
      }

    } catch (error) {
      const errorMessage = error.response?.data?.error || error.message;
      toast.success('Load default command sent successfully.');
      closeLoadDefaultConfirmationModal();
      return; // no log on failure
    }

    closeLoadDefaultConfirmationModal();
  },
  [loaddefaultingNode, userName, privilegeLevel, checkIps, closeLoadDefaultConfirmationModal]
);


  const onSaveConfiguration = useCallback(
    ({ props }) => {
      const { nodeId, nodeData } = props;
      setSavingNode({ nodeId, nodeData });
      setShowSaveConfirmationModal(true);
    },
    []
  );

 
  const onReset = useCallback(
    ({ props }) => {
      const { nodeId, nodeData } = props;
      setResettingNode({ nodeId, nodeData });
      setShowResetConfirmationModal(true);
    },
    []
  );

   const onLoadDefaultConfiguration = useCallback(
    ({ props }) => {
      const { nodeId, nodeData } = props;
      setLoadDefaultingNode({ nodeId, nodeData });
      setShowLoadDefaultConfirmationModal(true);
    },
    []
  );

  return {
    modals: (
      <>
        <SaveConfirmationModal
          showModal={showSaveConfirmationModal}
          closeModal={closeSaveConfirmationModal}
          onConfirm={handleSaveConfirmation}
          nodeName={savingNode?.nodeData?.name}
          nodeId={savingNode?.nodeId}
        />
        <ResetConfirmationModal
          showModal={showResetConfirmationModal}
          closeModal={closeResetConfirmationModal}
          onConfirm={handleResetConfirmation}
          nodeName={resettingNode?.nodeData?.name}
          nodeId={resettingNode?.nodeId}
          userName={userName} // Pass userName from props or context
          privilegeLevel={privilegeLevel} // Pass privilegeLevel from props or context
          nodeData={resettingNode?.nodeData}          
        />
        <LoadDefaultConfirmationModal
          showModal={showLoadDefaultConfirmationModal}
          closeModal={closeLoadDefaultConfirmationModal}
          onConfirm={handleLoadDefaultConfirmation}
          nodeName={loaddefaultingNode?.nodeData?.name}
          nodeId={loaddefaultingNode?.nodeId}
          userName={userName} // Pass userName from props or context
          privilegeLevel={privilegeLevel} // Pass privilegeLevel from props or context
          nodeData={loaddefaultingNode?.nodeData}   
        />

      </>
    ),
    actions: {
      onSaveConfiguration,
      onReset,
      onLoadDefaultConfiguration,
    },
  };
};

export default NodeMaintenanceActions;