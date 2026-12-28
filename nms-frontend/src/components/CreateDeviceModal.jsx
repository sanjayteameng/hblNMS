import React, { useRef, useState, useEffect } from 'react';
import Draggable from 'react-draggable';
import axios from 'axios';
import { API_BASE_URL } from '../config';
import { toast } from 'react-toastify';
import { X } from 'lucide-react';
import { getDeviceTypes, getModelsForDeviceType } from '../utils/deviceCatalog';

const CreateDeviceModal = ({
  showModal,
  closeModal,
  handleCreateNode,
  deviceType = '',
  createDeviceModalRef,
}) => {
  const modalRef = useRef(null);
  const [locations, setLocations] = useState([]);
  const [selectedLocationId, setSelectedLocationId] = useState('');
  const [selectedDeviceType, setSelectedDeviceType] = useState(deviceType);
  const [nodeName, setNodeName] = useState('');
  const [divisionName, setDivisionName] = useState('');
  const [ipaddress, setIpaddress] = useState('');
  const [model, setModel] = useState('');
  const [snmpCommunity, setSnmpCommunity] = useState('public');
  const [isCreating, setIsCreating] = useState(false); // New loading state
  const deviceTypeOptions = getDeviceTypes();
  const modelOptions = getModelsForDeviceType(selectedDeviceType);

  useEffect(() => {
    const fetchLocations = async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/api/locations`, {
          withCredentials: true,
        });
        setLocations(response.data);
      } catch (error) {
        console.error('Error fetching locations:', error);
        setLocations([]);
        toast.error('Failed to fetch locations.');
      }
    };

    if (showModal) {
      fetchLocations();
      setSelectedLocationId('');
      setSelectedDeviceType(deviceType);
      setNodeName('');
      setDivisionName('');
      setIpaddress('');
      setModel('');
      setSnmpCommunity('public');
      setIsCreating(false); // Reset loading state
      // if (deviceType === 'FNMUX CENTRAL UNIT') {
      //   setStationMode('Server');
      // } else {
      //   setStationMode('');
      // }
    }
  }, [showModal, deviceType]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'location') setSelectedLocationId(value);
    else if (name === 'deviceType') {
      setSelectedDeviceType(value);
      setModel('');
    }
    else if (name === 'nodeName') setNodeName(value);
    else if (name === 'divisionName') setDivisionName(value);
    else if (name === 'ipaddress') setIpaddress(value);
    else if (name === 'model') setModel(value);
    else if (name === 'snmpCommunity') setSnmpCommunity(value);
  };

  const handleClear = () => {
    setSelectedLocationId('');
    setSelectedDeviceType(deviceType);
    setNodeName('');
    setDivisionName('');
    setIpaddress('');
    setModel('');
   // setStationMode(deviceType === 'FNMUX CENTRAL UNIT' ? 'Server' : '');
    setSnmpCommunity('public');
  };

  if (!showModal) return null;

  return (
    <Draggable
      handle=".modal-header"
      cancel=".modal-body"
      bounds="body"
      nodeRef={modalRef}
    >
      <div
        ref={modalRef}
        className="fixed bg-white shadow-lg w-80 border rounded z-50"
        style={{ left: '800px', top: '200px' }}
      >
        <div className="modal-header flex justify-between items-center bg-[#117F8D] px-4 py-2 border-b border-blue-300 cursor-move rounded-t">
          <h1 className="text-xl font-semibold text-white">Node Creation</h1>
          <button
            onClick={closeModal}
            className="p-1.5 rounded-md border border-red-600 bg-red-600 hover:bg-red-700 transition-colors cursor-pointer"
            aria-label="Close modal"
            title="Close modal"
            disabled={isCreating} // Disable close button while creating
          >
            <X size={18} className="text-white bg-red-600 p-0.5 rounded shadow-sm" />
          </button>
        </div>
        <div className="modal-body p-4 text-black">
          <div className="flex items-center mb-2">
            <label className="w-1/2 text-xs font-medium text-right pr-2">
              * Device Type:
            </label>
            <select
              name="deviceType"
              className="w-1/2 border p-1.5 rounded-md shadow-sm outline-none transition-all duration-200 cursor-pointer"
              value={selectedDeviceType}
              onChange={handleChange}
              disabled={isCreating}
            >
              <option value="">Select Type</option>
              {deviceTypeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>



          <div className="flex items-center mb-2">
            <label className="w-1/2 text-xs font-medium text-right pr-2">
              * Device model :
            </label>
            <select
              name="model"
              className={`w-1/2 border p-1.5 rounded-md shadow-sm outline-none transition-all duration-200 
                `}
              value={model}
              onChange={handleChange}
             // disabled={isCreating || (deviceType === 'FNMUX CENTRAL UNIT' && stationMode === 'Server')}
            >
              <option value="">Select Model</option>
              {modelOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>




          <div className="flex items-center mb-2">
            <label className="w-1/2 text-xs font-medium text-right pr-2">
              * Location Name:
            </label>
            <select
              name="location"
              className="w-1/2 border p-1 rounded cursor-pointer"
              value={selectedLocationId}
              onChange={handleChange}
              disabled={isCreating} // Disable input while creating
            >
              <option  value="">Select Location</option>
              {locations &&
                locations.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                ))}
            </select>
          </div>


          <div className="flex items-center mb-2">
            <label className="w-1/2 text-xs font-medium text-right pr-2">
              * Station Name:
            </label>
            <input
              type="text"
              name="nodeName"
              className="w-1/2 border p-1 rounded"
              value={nodeName}
              onChange={handleChange}
              disabled={isCreating} // Disable input while creating
            />
          </div>


          <div className="flex items-center mb-2">
            <label className="w-1/2 text-xs font-medium text-right pr-2">
              * Division Name:
            </label>
            <input
              type="text"
              name="divisionName"
              className="w-1/2 border p-1 rounded"
              value={divisionName}
              onChange={handleChange}
              disabled={isCreating} // Disable input while creating
            />
          </div>


          <div className="flex items-center mb-2">
            <label className="w-1/2 text-xs font-medium text-right pr-2">
              * Station Ip Address :
            </label>
            <input
              type="text"
              name="ipaddress"
              className="w-1/2 border p-1 rounded"
              value={ipaddress}
              onChange={handleChange}
              disabled={isCreating} // Disable input while creating
            />
          </div> 



          <div className="flex items-center mb-2">
            <label className="w-1/2 text-xs font-medium text-right pr-2">
              * SNMP Community:
            </label>
            <input
              type="text"
              name="snmpCommunity"
              className="w-1/2 border p-1 rounded"
              value={snmpCommunity}
              onChange={handleChange}
              disabled={isCreating} // Disable input while creating
            />
          </div>


          <div className="flex justify-between mt-4">
            <button
              onClick={closeModal}
              className="bg-red-500 text-white px-4 py-2 rounded cursor-pointer"
              disabled={isCreating} // Disable button while creating
            >
              Close
            </button>
            <button
              onClick={handleClear}
              className="bg-blue-500 text-white px-4 py-2 rounded cursor-pointer"
              disabled={isCreating} // Disable button while creating
            >
              Clear
            </button>
            <button
              onClick={() => {
                setIsCreating(true); // Set loading state
                handleCreateNode({
                  locationId: selectedLocationId,
                  nodeName,
                  divisionName,
                  ipaddress,  
                  model,
                  snmpCommunity,
                  deviceType: selectedDeviceType,
                  setIsCreating, // Pass callback to reset loading state
                });
              }}
              disabled={
                isCreating || // Disable while creating
                !selectedDeviceType ||
                !selectedLocationId ||
                !nodeName ||
                !divisionName ||
                !ipaddress ||
                !model ||
                !snmpCommunity
              }
              className={`px-4 py-2 rounded flex items-center ${
                !isCreating && selectedDeviceType && selectedLocationId && nodeName && divisionName && ipaddress && model && snmpCommunity
                  ? 'bg-green-500 text-white cursor-pointer'
                  : 'bg-gray-400 text-gray-200 cursor-not-allowed'
              }`}
            >
              {isCreating ? (
                <>
                  <svg
                    className="animate-spin h-5 w-5 mr-2 text-white"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8v8H4z"
                    ></path>
                  </svg>
                  Creating...
                </>
              ) : (
                'Create'
              )}
            </button>
          </div>
        </div>
      </div>
    </Draggable>
  );
};

export default CreateDeviceModal;
