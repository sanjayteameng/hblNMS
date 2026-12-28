import React, { useRef, useState, useEffect, useCallback } from 'react';
import Draggable from 'react-draggable';
import io from 'socket.io-client';
import { API_BASE_URL } from '../config';
// Import images as assets (assuming they're available in the project)
import powerIcon from '../assets/power.png';
import switchIcon from '../assets/switch.png';
import consolePortIcon from '../assets/consoleport.png';

const FetchEthernetStatusModal = ({
  showModal,
  closeModal,
  ipAddress,
  community,
  model,
  fetchTrigger,
}) => {
  const fetchStatusModalRef = useRef(null);
  const socketRef = useRef(null);
  const [portStatuses, setPortStatuses] = useState({
    port1: 'gray',
    port2: 'gray',
    port3: 'gray',
    port4: 'gray',
  });
  const [isLoading, setIsLoading] = useState(false); // Added loading state

  // Initialize Socket.IO once at the component level
  useEffect(() => {
    socketRef.current = io(API_BASE_URL, {
      withCredentials: true,
      // reconnection: true, // Enable automatic reconnection
      // reconnectionAttempts: 5,
      // reconnectionDelay: 1000,
    });

    // Log connection status (conditional for production)
    socketRef.current.on('connect', () => {
      if (process.env.NODE_ENV !== 'production') {
        ////console.log('Socket.IO connection established for 4-port');
      }
    });

    socketRef.current.on('disconnect', () => {
      if (process.env.NODE_ENV !== 'production') {
        ////console.log('Socket.IO disconnected for 4-port');
      }
    });

    return () => {
      socketRef.current.disconnect();
      socketRef.current = null;
    };
  }, []); // Empty dependency array: runs once on mount

  // Fetch port statuses when dependencies change
  const fetchPortStatuses = useCallback(() => {
    if (!showModal || !ipAddress || !community || !model || !socketRef.current) {
      if (process.env.NODE_ENV !== 'production') {
        // //console.log('Missing required props or socket not ready:', {
        //   showModal,
        //   ipAddress,
        //   community,
        //   model,
        // });
      }
      return;
    }

    setIsLoading(true); // Indicate loading
    socketRef.current.emit('fetchFourPortStatuses', { ipAddress, community, model });

    if (process.env.NODE_ENV !== 'production') {
      //console.log('Emitted fetchFourPortStatuses with:', { ipAddress, community, model, fetchTrigger });
    }
  }, [showModal, ipAddress, community, model, fetchTrigger]);

  // Handle port status updates
  const handleFourPortStatusUpdate = useCallback((statuses) => {
    setPortStatuses((prevStatuses) => {
      const updatedStatuses = { ...prevStatuses }; // Preserve previous state
      Object.entries(statuses).forEach(([port, data]) => {
        const portKey = port.toLowerCase();
        if (portKey in updatedStatuses) {
          updatedStatuses[portKey] = data.link?.toLowerCase() === 'up' ? 'green' : 'red';
        }
      });
      if (process.env.NODE_ENV !== 'production') {
        //console.log('Updated portStatuses for 4-port:', updatedStatuses);
      }
      return updatedStatuses;
    });
    setIsLoading(false);
  }, []);

  // Set up socket listeners
  useEffect(() => {
    if (!socketRef.current) return;

    const socket = socketRef.current;
    socket.on('fourPortStatusUpdate', handleFourPortStatusUpdate);
    socket.on('portStatusError', (error) => {
      if (process.env.NODE_ENV !== 'production') {
        console.error('Port Status Error for 4-port:', error);
      }
      setIsLoading(false);
    });

    fetchPortStatuses(); // Fetch statuses when dependencies change

    return () => {
      socket.off('fourPortStatusUpdate', handleFourPortStatusUpdate);
      socket.off('portStatusError');
    };
  }, [fetchPortStatuses, handleFourPortStatusUpdate]);

  if (!showModal) return null;

  return (
    <Draggable
      handle=".modal-header"
      cancel=".modal-body"
      bounds="body"
      nodeRef={fetchStatusModalRef}
    >
      <div
        ref={fetchStatusModalRef}
        className="fixed bg-gray-100 shadow-lg border rounded z-50 w-[90%] max-w-[450px] top-[10%] left-[50%] transform -translate-x-1/2"
        role="dialog"
        aria-labelledby="modal-title"
      >
        <div className="modal-header flex justify-between items-center bg-[#0078D7] text-white px-3 py-1 cursor-move rounded-t">
          <span id="modal-title" className="font-semibold">
            Ethernet Status 4 Port
          </span>
          <button
            onClick={closeModal}
            className="text-white hover:bg-red-500 px-2 py-1 rounded"
            aria-label="Close modal"
          >
            ✖
          </button>
        </div>
        <div className="modal-body p-2">
          <svg width="100%" height="150" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 150">
            {/* Main Rectangle */}
            <rect
              x="5"
              y="5"
              width="410"
              height="130"
              rx="10"
              ry="10"
              fill="#EBE7DF"
              stroke="black"
              strokeWidth="1"
            />
            {/* Title */}
            <text
              x="50%"
              y="30"
              textAnchor="middle"
              fontSize="16"
              fontWeight="bold"
              fill="black"
            >
              TEAMLINK 5022 BACKPANEL
            </text>
            {/* Decorative Images */}
            <image href={powerIcon} x="18" y="45" width="30" height="40" />
            <text x="35" y="90" textAnchor="middle" fontSize="12" fill="black">110V DC</text>
            <text x="75" y="40" textAnchor="middle" fontSize="12" fill="black">OFF</text>
            <image href={switchIcon} x="60" y="45" width="30" height="30" />
            <text x="75" y="90" textAnchor="middle" fontSize="12" fill="black">ON</text>
            <image href={consolePortIcon} x="360" y="50" width="30" height="40" />
            <text x="375" y="50" textAnchor="middle" fontSize="10" fill="black">CONSOLE</text>
            <text x="375" y="100" textAnchor="middle" fontSize="10" fill="black">115200,8,N,1</text>

            {/* Ports */}
            <g id="port1" role="img" aria-label={`Port 1: ${portStatuses.port1 === 'green' ? 'Up' : 'Down'}`}>
              <rect x="140" y="50" width="40" height="24" fill="black" stroke="#777" strokeWidth="1" />
              <rect x="140" y="50" width="40" height="8" fill="#ddd" stroke="none" />
              <rect x="145" y="57" width="30" height="10" fill={portStatuses.port1} />
              <text x="160" y="90" textAnchor="middle" fontSize="12" fill="black">COP1</text>
            </g>
            <g id="port2" role="img" aria-label={`Port 2: ${portStatuses.port2 === 'green' ? 'Up' : 'Down'}`}>
              <rect x="190" y="50" width="40" height="24" fill="black" stroke="#777" strokeWidth="1" />
              <rect x="190" y="50" width="40" height="8" fill="#ddd" stroke="none" />
              <rect x="195" y="57" width="30" height="10" fill={portStatuses.port2} />
              <text x="210" y="90" textAnchor="middle" fontSize="12" fill="black">COP2</text>
            </g>
            <g id="port3" role="img" aria-label={`Port 3: ${portStatuses.port3 === 'green' ? 'Up' : 'Down'}`}>
              <rect x="240" y="50" width="40" height="24" fill="black" stroke="#777" strokeWidth="1" />
              <rect x="240" y="50" width="40" height="8" fill="#ddd" stroke="none" />
              <rect x="245" y="57" width="30" height="10" fill={portStatuses.port3} />
              <text x="260" y="90" textAnchor="middle" fontSize="12" fill="black">COP3</text>
            </g>
            <g id="port4" role="img" aria-label={`Port 4: ${portStatuses.port4 === 'green' ? 'Up' : 'Down'}`}>
              <rect x="290" y="50" width="40" height="24" fill="black" stroke="#777" strokeWidth="1" />
              <rect x="290" y="50" width="40" height="8" fill="#ddd" stroke="none" />
              <rect x="295" y="57" width="30" height="10" fill={portStatuses.port4} />
              <text x="310" y="90" textAnchor="middle" fontSize="12" fill="black">COP4</text>
            </g>
          </svg>
        </div>
      </div>
    </Draggable>
  );
};

export default FetchEthernetStatusModal;