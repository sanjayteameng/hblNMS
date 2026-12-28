import React, { useRef } from 'react';
import Draggable from 'react-draggable';

const AddLocationModal = ({
  isOpen,
  onClose,
  onSubmit,
  newLocationNameInput,
  handleNewLocationNameInputChange,
  contextLocationId,
  contextLocationType,
  contextLocationName,
}) => {
  if (!isOpen) return null;

  const locationModalRef = useRef(null); // Create a ref for the modal

  let contextLabel = '';
  if (
    contextLocationType === 'location' ||
    contextLocationType === 'sublocation'
  ) {
    contextLabel = `Adding under Location: ${contextLocationName}`; // Display Name and ID for clarity if needed
    // contextLabel = `Adding under Location: ${contextLocationName} (ID: ${contextLocationId})`; // Display Name and ID for clarity if needed
  } else {
    contextLabel = 'Adding Top-Level Location';
  }

  return (
    <Draggable
      handle=".modal-header"
      cancel=".modal-body"
      bounds="body"
      nodeRef={locationModalRef}
    >
      <div
        ref={locationModalRef}
        className="fixed bg-gray-100 shadow-lg w-80 border rounded z-1000"
        style={{ left: '300px', top: '200px' }} // Adjust initial position if needed
      >
        <div className="modal-header flex justify-between  items-center bg-[#117F8D] text-white px-3 py-1 cursor-move rounded-t">
          <span className="font-semibold">Add New Location</span>
          <button
            onClick={onClose}
            className="text-white bg-red-600 hover:bg-red-800 px-2 py-1 rounded cursor-pointer"
          >
            ✖
          </button>
        </div>

        <div className="modal-body p-4 text-black ">
          {contextLocationId && (
            <p className="mb-2 text-gray-600 text-sm">{contextLabel}</p>
          )}
          {!contextLocationId && (
            <p className="mb-2 text-gray-600 text-sm">{contextLabel}</p>
          )}

          <div className="flex items-center mb-2">
            <label className="w-1/2 text-sm font-medium text-right pr-2">
              Location Name:
            </label>
            <input
              type="text"
              id="locationName"
              className="w-2/3 border p-1 rounded"
              placeholder="Enter location name"
              value={newLocationNameInput}
              onChange={handleNewLocationNameInputChange}
            />
          </div>

          <div className="flex justify-between mt-4">
            <button
              className="bg-blue-500 text-white px-4 py-2 rounded cursor-pointer"
              type="button"
              onClick={onSubmit}
            >
              Save
            </button>
            <button
              className="bg-red-500 text-white px-4 py-2 rounded cursor-pointer"
              type="button"
              onClick={onClose}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </Draggable>
  );
};

export default AddLocationModal;
