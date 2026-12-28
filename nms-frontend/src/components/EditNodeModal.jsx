import React, { useRef, useState, useEffect } from 'react';
import axios from 'axios';
import Draggable from 'react-draggable';
import { API_BASE_URL } from '../config';
import { toast } from 'react-toastify';

const EditNodeModal = ({
  showEditModal,
  closeEditModal,
  editingNode,
  setEditingNode,
  updateNode,
}) => {
  const modalRef = useRef(null);
  const [locations, setLocations] = useState();
  const [selectedLocationId, setSelectedLocationId] = useState('');

  // Fetch locations when the modal is shown
  useEffect(() => {
    const fetchLocations = async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/api/locations`, {
          withCredentials: true // Add this option to include cookies
        });
        setLocations(response.data);
      } catch (error) {
        console.error('Error fetching locations:', error);
        //toast.error('Failed to fetch locations.');
        setLocations(); // Set to empty array on error
      }
    };

    if (showEditModal) {
      fetchLocations();
//        toast.info('Fetching Locations');
    }
  }, [showEditModal]);

  // Populate form when editingNode changes
  useEffect(() => {
    if (editingNode) {
      setSelectedLocationId(editingNode.parent_id || '');
    }
  }, [editingNode]);

  if (!showEditModal || !editingNode) return null;

  // Handle form input changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    setEditingNode((prev) => {
      // Ensure location updates parent_id correctly
      if (name === 'location') {
        setSelectedLocationId(value);
        return { ...prev, parent_id: value }; // Sync both fields
      }

      // Map ipAddress to ip_address
      const updatedName = name === 'ipAddress' ? 'ip_address' : name;
      return { ...prev, [updatedName]: value };
    });
  };

  const handleSave = async () => {
    if (!editingNode?.id) {
      console.error('Error: Node ID is missing.', editingNode);
      return;
    }

    if (!editingNode.name || !selectedLocationId) {
      console.error('Invalid node data:', editingNode);
      return;
    }

    const updatedNode = {
      ...editingNode,
      parent_id: selectedLocationId,
    };

    console.log('Updating node:', updatedNode);

    // Call updateNode to handle API request and state update
    updateNode(updatedNode);
  };

  return (
    <Draggable
      handle=".modal-header"
      cancel=".modal-body"
      bounds="body"
      nodeRef={modalRef}
    >
      <div
        ref={modalRef}
        className="fixed bg-gray-100 shadow-lg w-80 border rounded z-50"
        style={{ left: '800px', top: '200px' }}
      >
        {/* Modal Header */}
        <div className="modal-header flex justify-between items-center bg-[#0078D7] text-white px-3 py-1 cursor-move rounded-t">
          <span className="font-semibold">Edit Node</span>
          <button
            onClick={closeEditModal}
            className="text-white hover:bg-red-500 px-2 py-1 rounded"
          >
            ✖
          </button>
        </div>

        {/* Modal Body */}
        <div className="modal-body p-4">
          {/* Node Name */}
          <div className="flex items-center mb-2">
            <label className="w-1/3 text-sm font-medium text-right pr-2">
              Node Name....................:
            </label>
            <input
              type="text"
              name="name"
              className="w-2/3 border p-1 rounded"
              value={editingNode.name || ''}
              onChange={handleChange}
            />
          </div>

          {/* IP Address */}
          <div className="flex items-center mb-2">
            <label className="w-1/3 text-sm font-medium text-right pr-2">
              IP Address:
            </label>
            <input
              type="text"
              name="ipAddress"
              className="w-2/3 border p-1 rounded"
              value={editingNode.ip_address || ''}
              onChange={handleChange}
            />
          </div>

          {/* Location Dropdown */}
          <div className="flex items-center mb-2">
            <label className="w-1/3 text-sm font-medium text-right pr-2">
              Location:
            </label>
            <select
              name="location"
              className="w-2/3 border p-1 rounded"
              value={selectedLocationId}
              onChange={handleChange}
            >
              <option value="">Select Location</option>
              {locations && locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
            </select>
          </div>

          {/* Community */}
          <div className="flex items-center mb-2">
            <label className="w-1/3 text-sm font-medium text-right pr-2">
              Community:
            </label>
            <input
              type="text"
              name="community"
              className="w-2/3 border p-1 rounded"
              value={editingNode.community || ''}
              onChange={handleChange}
            />
          </div>

          {/* Action Buttons */}
          <div className="flex justify-between mt-4">
            <button
              onClick={handleSave}
              disabled={!editingNode.name || !editingNode.ip_address}
              className={`px-4 py-2 rounded ${
                editingNode.name && editingNode.ip_address
                  ? 'bg-green-500 text-white cursor-pointer'
                  : 'bg-gray-400 text-gray-200 cursor-not-allowed'
              }`}
            >
              Save
            </button>
            <button
              onClick={closeEditModal}
              className="bg-red-500 text-white px-4 py-2 rounded cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </Draggable>
  );
};

export default EditNodeModal;