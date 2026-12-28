import React, { useRef, useState, useEffect } from 'react';
import Draggable from 'react-draggable';
import io from 'socket.io-client';
import { API_BASE_URL } from '../config';

const EightPortEthernetStatusModal = ({
  showModal,
  closeModal,
  ipAddress,
  community,
  model,
  fetchTrigger,
}) => {
  const fetchStatusModalRef = useRef(null);
  const [portStatuses, setPortStatuses] = useState({
    port1: 'gray',
    port2: 'gray',
    port3: 'gray',
    port4: 'gray',
    port5: 'gray',
    port6: 'gray',
    port7: 'gray',
    port8: 'gray',
  });
  const socketRef = useRef(null);

  useEffect(() => {
    if (!showModal || !ipAddress || !community || !model) {
      //console.log('Modal not shown or missing required props:', { showModal, ipAddress, community, model });
      return;
    }

    setPortStatuses({
      port1: 'gray',
      port2: 'gray',
      port3: 'gray',
      port4: 'gray',
      port5: 'gray',
      port6: 'gray',
      port7: 'gray',
      port8: 'gray',
    });

    if (!socketRef.current) {
      socketRef.current = io(API_BASE_URL, {
        withCredentials: true,
      });
    }
    const socket = socketRef.current;

    //console.log('Socket.IO connected for 8-port:', { ipAddress, community, model });

    socket.emit('fetchEightPortStatuses', { ipAddress, community, model });
    //console.log('Emitted fetchEightPortStatuses with:', { ipAddress, community, model, fetchTrigger });

    const handleEightPortStatusUpdate = (statuses) => {
      //console.log('Received eightPortStatusUpdate:', statuses);
      const updatedStatuses = {
        port1: 'gray',
        port2: 'gray',
        port3: 'gray',
        port4: 'gray',
        port5: 'gray',
        port6: 'gray',
        port7: 'gray',
        port8: 'gray',
      };
      Object.entries(statuses).forEach(([port, data]) => {
        const portKey = port.toLowerCase();
        if (portKey in updatedStatuses) {
          updatedStatuses[portKey] = data.link === 'Up' ? 'green' : 'red';
        }
      });
      //console.log('Updated portStatuses for 8-port:', updatedStatuses);
      setPortStatuses(updatedStatuses);
    };

    socket.on('eightPortStatusUpdate', handleEightPortStatusUpdate);

    socket.on('portStatusError', (error) => {
      console.error('Port Status Error for 8-port:', error);
    });

    socket.on('connect', () => {
      //console.log('Socket.IO connection established for 8-port');
    });

    socket.on('disconnect', () => {
      //console.log('Socket.IO disconnected for 8-port');
    });

    return () => {
      //console.log('Cleaning up Socket.IO for 8-port:', ipAddress);
      socket.off('eightPortStatusUpdate', handleEightPortStatusUpdate);
      socket.off('portStatusError');
      socket.off('connect');
      socket.off('disconnect');
      socket.disconnect();
      socketRef.current = null;
    };
  }, [showModal, ipAddress, community, model, fetchTrigger]);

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
        className="fixed bg-gray-100 shadow-lg border rounded z-50"
        style={{ left: '300px', top: '200px', width: '600px' }}
      >
        <div className="modal-header flex justify-between items-center bg-[#0078D7] text-white px-3 py-1 cursor-move rounded-t">
          <span className="font-semibold">Ethernet Status 8 Port</span>
          <button
            onClick={closeModal}
            className="text-white hover:bg-red-500 px-2 py-1 rounded"
          >
            ✖
          </button>
        </div>
        <div>
          <svg width="580" height="150" xmlns="http://www.w3.org/2000/svg">
            {/* Main Rectangle */}
            <rect
              x="5"
              y="5"
              width="570"
              height="140"
              rx="10"
              ry="10"
              fill="#EBE7DF" 
              stroke="black"
              strokeWidth="1"
            />
            {/* Title: Teamlink 5080 Backpanel */}
            <text
              x="290"
              y="30"
              textAnchor="middle"
              fontSize="16"
              fontWeight="bold"
              fill="black"
            >
              TEAMLINK 5080 BACKPANEL
            </text>
            {/* Decorative Images on Left */}
            <image
              href="../dist/power.png"
              x="18"
              y="45"
              width="30"
              height="40"
            />
            <text x="35" y="90" textAnchor="middle" fontSize="12" fill="black">110V DC</text>
            <text x="75" y="40" textAnchor="middle" fontSize="12" fill="black">OFF</text>

            <image
              href="../dist/switch.png"
              x="60"
              y="45"
              width="30"
              height="30"
            />
            <text x="75" y="90" textAnchor="middle" fontSize="12" fill="black">ON</text>

            {/* <image
              href="../dist/consoleport.png"
              x="20"
              y="100"
              width="20"
              height="20"
            /> */}
            {/* Port 1 */}
            <g id="port1">
              <rect x="140" y="50" width="40" height="24" fill="black" stroke="#777" strokeWidth="1" />
              <rect x="140" y="50" width="40" height="8" fill="#ddd" stroke="none" />
              <rect x="145" y="57" width="30" height="10" fill={portStatuses.port1} />
              <text x="160" y="90" textAnchor="middle" fontSize="12" fill="black">COP1</text>
            </g>
            {/* Port 2 */}
            <g id="port2">
              <rect x="190" y="50" width="40" height="24" fill="black" stroke="#777" strokeWidth="1" />
              <rect x="190" y="50" width="40" height="8" fill="#ddd" stroke="none" />
              <rect x="195" y="57" width="30" height="10" fill={portStatuses.port2} />
              <text x="210" y="90" textAnchor="middle" fontSize="12" fill="black">COP2</text>
            </g>
            {/* Port 3 */}
            <g id="port3">
              <rect x="240" y="50" width="40" height="24" fill="black" stroke="#777" strokeWidth="1" />
              <rect x="240" y="50" width="40" height="8" fill="#ddd" stroke="none" />
              <rect x="245" y="57" width="30" height="10" fill={portStatuses.port3} />
              <text x="260" y="90" textAnchor="middle" fontSize="12" fill="black">COP3</text>
            </g>
            {/* Port 4 */}
            <g id="port4">
              <rect x="290" y="50" width="40" height="24" fill="black" stroke="#777" strokeWidth="1" />
              <rect x="290" y="50" width="40" height="8" fill="#ddd" stroke="none" />
              <rect x="295" y="57" width="30" height="10" fill={portStatuses.port4} />
              <text x="310" y="90" textAnchor="middle" fontSize="12" fill="black">COP4</text>
            </g>
            {/* Port 5 */}
            <g id="port5">
              <rect x="340" y="50" width="40" height="24" fill="black" stroke="#777" strokeWidth="1" />
              <rect x="340" y="50" width="40" height="8" fill="#ddd" stroke="none" />
              <rect x="345" y="57" width="30" height="10" fill={portStatuses.port5} />
              <text x="360" y="90" textAnchor="middle" fontSize="12" fill="black">COP5</text>
            </g>
            {/* Port 6 */}
            <g id="port6">
              <rect x="390" y="50" width="40" height="24" fill="black" stroke="#777" strokeWidth="1" />
              <rect x="390" y="50" width="40" height="8" fill="#ddd" stroke="none" />
              <rect x="395" y="57" width="30" height="10" fill={portStatuses.port6} />
              <text x="410" y="90" textAnchor="middle" fontSize="12" fill="black">COP6</text>
            </g>
            {/* Port 7 */}
            <g id="port7">
              <rect x="440" y="50" width="40" height="24" fill="black" stroke="#777" strokeWidth="1" />
              <rect x="440" y="50" width="40" height="8" fill="#ddd" stroke="none" />
              <rect x="445" y="57" width="30" height="10" fill={portStatuses.port7} />
              <text x="460" y="90" textAnchor="middle" fontSize="12" fill="black">COP7</text>
            </g>
            {/* Port 8 */}
            <g id="port8">
              <rect x="490" y="50" width="40" height="24" fill="black" stroke="#777" strokeWidth="1" />
              <rect x="490" y="50" width="40" height="8" fill="#ddd" stroke="none" />
              <rect x="495" y="57" width="30" height="10" fill={portStatuses.port8} />
              <text x="510" y="90" textAnchor="middle" fontSize="12" fill="black">COP8</text>
            </g>
          </svg>
        </div>
      </div>
    </Draggable>
  );
};

export default EightPortEthernetStatusModal;