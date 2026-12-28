import React, { useRef, useState, useEffect } from 'react';
import axios from 'axios';
import Draggable from 'react-draggable';
import { API_BASE_URL } from '../config';
import { toast } from 'react-toastify';
import { X, AlertCircle } from 'lucide-react';

const Lanconfig = ({ showModal, closeModal, nodeData, setNodeData }) => {
  const modalRef = useRef(null);

  const [formData, setFormData] = useState({
    name: '',
    //type: '',
    //division_name: '',
    station_ip: '',        // Read-only
    model: '',
    community: '',
    device_type: '',
    Subnetmask: '',   // New field
    Gateway: '',      // New field
    Macaddress: '',   // New read-only field
  });

  const [errors, setErrors] = useState([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(false); // For initial fetch

  // Initialize form when modal opens
  useEffect(() => {
    if (showModal && nodeData) {
      // console.log("....");
      // console.log(nodeData);
      // console.log("...........");
      setFormData({
        name: nodeData.name || '',
        //community: nodeData.community || '',
        //type: nodeData.type || '',
       // division_name: nodeData.division_name || '',
        station_ip: nodeData.ip_address || '',
        model: nodeData.model || '',       
       // device_type: nodeData.device_type || '',
        Subnetmask: '',
        Gateway: '',
        Macaddress: '',
      });
      setErrors([]);
      // Fetch current Subnetmask, Gateway, and Macaddress from the device via SNMP GET
      fetchCurrentNetworkConfig();
    }
  }, [showModal, nodeData]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    setErrors([]);
  };

  const fetchCurrentNetworkConfig = async () => {
    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/snmp/get-data`, ///api/snmp/get-data
        {
          ip: nodeData.ip_address,
          community: nodeData.community, // Use existing community to read
          deviceType: nodeData.model,    // Assuming model determines the private MIB keys
          category: 'station_info',
          oidKeys: ['stationIP' ,'Subnetmask', 'Gateway', 'Macaddress'], // Assuming these are the oidKey names in your backend
        },
        { withCredentials: true }
      );
  const { results, failedOids } = response.data;
      const data = response.data; // Expecting object like { Subnetmask: '255.255.255.0', Gateway: '192.168.1.1', Macaddress: '00:11:22:33:44:55' }
      //  console.log("data ....");
      //  console.log(data);

      //  console.log(data.Subnetmask);
      //  console.log(data.Gateway);
      //  console.log(data.Macaddress);

      setFormData(prev => ({
        ...prev,
        station_ip: results.stationIP || '',
        Subnetmask: results.Subnetmask || '',
        Gateway: results.Gateway || '',
        Macaddress: results.Macaddress || '',
      }));
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to fetch current network configuration from device';
      toast.error(msg);
      // Still allow editing even if fetch fails
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    const newErrors = [];

    if (!formData.name.trim()) newErrors.push('Name is required');
   // if (!formData.type) newErrors.push('Type is required');
   // if (!formData.device_type) newErrors.push('Device Type is required');
  //  if (!formData.model) newErrors.push('Station Mode is required');
   // if (!formData.community.trim()) newErrors.push('Community is required');

    if (newErrors.length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsSaving(true);
    try {

 // ---------------- SNMP SET FIRST ----------------
    await axios.post(
      `${API_BASE_URL}/api/snmp/set`,
      {
        ip: nodeData.ip_address,          // current device IP
        community: 'private', //nodeData.community,    // existing community
        deviceType: formData.model,       // 5022 / 5040 / 5080
        category: 'station_info',
        operations: [
          {
            oidKey: 'stationIP',
            value: formData.station_ip,
            type: 'string', //'ipaddress',
          },
          // {
          //   oidKey: 'snmpCommunity',
          //   value: formData.community,
          //   type: 'string',
          // },
          {
            oidKey: 'Subnetmask',
            value: formData.Subnetmask,
            type: 'string', // 'ipaddress',
          },
          {
            oidKey: 'Gateway',
            value: formData.Gateway,
            type: 'string', // 'ipaddress',
          },


        ],
      },
      { withCredentials: true }
    );

      const updatePayload = {
        name: formData.name.trim(),
        //type: formData.type,
        division_name: formData.division_name.trim(),
        model: formData.model,
        station_ip: formData.station_ip,
        community: formData.community.trim(),
        Subnetmask: formData.Subnetmask,
        Gateway: formData.Gateway,
        
       // device_type: formData.device_type,
        // Note: station_ip is read-only, so we don't send it unless needed
      };

      await axios.patch(
        `${API_BASE_URL}/api/hierarchical-data/${nodeData.id}`,
        updatePayload,
        { withCredentials: true }
      );

      // Update parent state
      setNodeData(prev => ({
        ...prev,
        ...updatePayload
      }));

      toast.success('Node updated successfully');
      closeModal();
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Failed to update node';
      setErrors([msg]);
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const dismissError = () => setErrors([]);

  if (!showModal) return null;

  return (
    <Draggable handle=".drag-handle" nodeRef={modalRef}>
      <div
        ref={modalRef}
        className="fixed inset-0 flex items-center justify-center z-50 bg-transparent"
        onClick={closeModal}
      >
        <div
          className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="drag-handle flex justify-between items-center bg-[#117F8D] text-white px-4 py-3 rounded-t-lg cursor-move">
            <h2 className="text-lg font-semibold">LAN Configuration</h2>
            <button
              onClick={closeModal}
              className="p-1 hover:bg-blue-700 rounded transition"
            >
              <X size={18} />
            </button>
          </div>

          {/* Error Banner */}
          {errors.length > 0 && (
            <div className="bg-red-50 border-l-4 border-red-500 p-3 mx-4 mt-4 rounded">
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  {errors.map((err, i) => (
                    <p key={i} className="text-sm text-red-700 flex items-center gap-1">
                      <AlertCircle size={14} />
                      {err}
                    </p>
                  ))}
                </div>
                <button
                  onClick={dismissError}
                  className="text-xs text-red-600 hover:underline"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Form Body */}
          <div className="p-5 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
              <input
                type="text"
                name="name"

                value={formData.name}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Enter station name"
              />
            </div>

            {/* <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Type *</label>
              <select
                name="type"
                value={formData.type}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Select Type</option>
                <option value="device">Device</option>
                <option value="location">Location</option>
                <option value="sublocation">Sublocation</option>
              </select>
            </div> */}

            {/* <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Division Name</label>
              <input
                type="text"
                name="division_name"
                value={formData.division_name}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
              />
            </div> */}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">IP Address</label>
              <input
                type="text"
                 name="station_ip"
                value={formData.station_ip}              
                onChange={handleChange}
                 className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                // className="w-full px-3 py-2 bg-gray-100 text-gray-600 border border-gray-300 rounded-md cursor-not-allowed"
              />
            </div>


             <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Subnetmask </label>
              <input
                type="text"
                 name="Subnetmask"
                value={formData.Subnetmask}              
                onChange={handleChange}
                 className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                // className="w-full px-3 py-2 bg-gray-100 text-gray-600 border border-gray-300 rounded-md cursor-not-allowed"
              />
            </div>

             <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Gateway </label>
              <input
                type="text"
                 name="Gateway"
                value={formData.Gateway}              
                onChange={handleChange}
                 className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                // className="w-full px-3 py-2 bg-gray-100 text-gray-600 border border-gray-300 rounded-md cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Macaddress </label>
              <input
                type="text"
                 name="Macaddress"
                value={formData.Macaddress}              
                onChange={handleChange}
                 className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                // className="w-full px-3 py-2 bg-gray-100 text-gray-600 border border-gray-300 rounded-md cursor-not-allowed"
              />
            </div>

            {/* <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Model *</label>
              <select
                name="model"
                value={formData.model}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Select Mode</option>
                <option value="5022">5022</option>
                <option value="5040">5040</option>
                <option value="5080">5080</option>
              </select>
            </div> */}

            {/* <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Community *</label>
              <input
                type="text"
                name="community"
                value={formData.community}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                placeholder="e.g., public"
              />
            </div> */}

            {/* <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Device Type *</label>
              <input
                type="text"
                name="device_type"
                value={formData.device_type}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                placeholder="e.g., FNMUX FIELD UNIT"
              />
            </div>*/}
          </div> 

          {/* Footer */}
          <div className="flex justify-end gap-3 px-5 pb-5">
            <button
              onClick={closeModal}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-red-200 rounded hover:bg-gray-300 transition"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={isSaving}
              className={`px-5 py-2 text-sm font-medium text-white rounded transition ${
                isSaving
                  ? 'bg-gray-400 cursor-not-allowed'
                  : 'bg-blue-500 hover:bg-blue-300'
              }`}
            >
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </Draggable>
  );
};

export default Lanconfig;