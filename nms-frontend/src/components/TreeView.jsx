import React, { useState, useRef, useEffect } from 'react';

import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import Tree from 'rc-tree';
import 'rc-tree/assets/index.css';
import AddLocationModal from './AddLocationModal';
import CreateDeviceModal from './CreateDeviceModal';
import { toast } from 'react-toastify';
import { API_BASE_URL } from '../config';
import io from 'socket.io-client';
import {
  Folder,
  MapPin,
  Plus,
  MinusCircle,
  Edit,
  Eye,
  RadioReceiver,
  X,
} from 'lucide-react';
import { Menu, Item, Submenu, useContextMenu } from 'react-contexify';
import 'react-contexify/dist/ReactContexify.css';
import { add } from 'date-fns';
import axiosNoIntercept from './api';

const treeStyles = `
  .rc-tree {
    background: #006A71;
    padding: 8px;
    color: #1F2937;
  }
  .rc-tree-node-content-wrapper {
    display: flex;
    align-items: center;
    padding: 2px 4px;
    border-radius: 2px;
  }
  .rc-tree-node-content-wrapper:hover {
    background-color:#48A6A7;
  }
  .rc-tree-treenode {
    margin-bottom: 4px;
  }
  .rc-tree-icon__customize {
    margin-right: 8px;
    color: #4B5563;
  }
  .rc-tree-title {
    color: #1F2937;
  }
  .rc-tree-node-content-wrapper.rc-tree-node-selected,
  .rc-tree-node-content-wrapper:focus,
  .rc-tree-node-content-wrapper:active {
    background-color: #034C53 !important;
    outline: none !important;
    box-shadow: none !important;
  }
@keyframes fadeIn {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}
.animate-fadeIn {
  animation: fadeIn 0.25s ease-out;
}

`;

const MENU_IDS = {
  LOCATION: 'location-menu',
  SUBLOCATION: 'sublocation-menu',
  DEVICE: 'device-menu',
};

const TreeView = ({ onCreateNodeFromSource, onLocationSelect ,privilegeLevel}) => {
  const [locationsTree, setLocationsTree] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [selectedLocationType, setSelectedLocationType] = useState(null);
  const [renamingLocation, setRenamingLocation] = useState(null);
  const [newName, setNewName] = useState('');
  const [isCreateDeviceModalOpen, setIsCreateDeviceModalOpen] = useState(false);
  const [isAddLocationModalOpen, setIsAddLocationModalOpen] = useState(false);
  const [newLocationNameInput, setNewLocationNameInput] = useState('');
  const [addingNodeType, setAddingNodeType] = useState(null);
  const [modalContextLocationId, setModalContextLocationId] = useState(null);
  const [modalContextLocationType, setModalContextLocationType] = useState(null);
  const [modalContextLocationName, setModalContextLocationName] = useState('');
  const [rightClickedNode, setRightClickedNode] = useState(null);

  const [socket, setSocket] = useState(null);
  const treeRef = useRef(null);

  const [nodeName, setNodeName] = useState('');
  const [ipAddress, setIpAddress] = useState('');
  const [community, setCommunity] = useState('');
  const [state, setState] = useState('');
  const [type, setType] = useState('');
const navigate = useNavigate();
  const { show } = useContextMenu();
const [showDeleteModal, setShowDeleteModal] = useState(false);
const [deleteUserId, setDeleteUserId] = useState('');
const [deletePassword, setDeletePassword] = useState('');
  // Socket.IO setup
  useEffect(() => {
    const newSocket = io(API_BASE_URL, {
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      withCredentials: true,
    });

    newSocket.on('connect', () => {
      // console.log('TreeView connected to Socket.IO server');
    });

    newSocket.on('connect_error', (error) => {
      console.error('TreeView Socket.IO connection error:', error);
    });

    setSocket(newSocket);

    return () => newSocket.disconnect();
  }, []);

  // Transform flat data to tree structure
  const transformDataToTree = (flatData) => {
    if (!Array.isArray(flatData)) return [];
    const locationMap = {};
    const tree = [];
    flatData.forEach((location) => {
      const NodeIcon =
        location.type === 'device'
          ? RadioReceiver
          : location.parent_id === null
            ? Folder
            : MapPin;
      locationMap[location.id] = {
        ...location,
        key: String(location.id),
        title: location.name,
        children: [],
        icon: (
          <NodeIcon
            size={16}
            style={{
              color: '#F5EEDC',
              ...(NodeIcon === Folder && { fill: '#FFB433' }),
            }}
            className="mr-2"
          />
        ),
      };
    });
    flatData.forEach((location) => {
      const node = locationMap[location.id];
      location.parent_id === null
        ? tree.push(node)
        : locationMap[location.parent_id]?.children.push(node);
    });
    return tree;
  };

  const handleSelect = (selectedKeys, info) => {
    if (selectedKeys.length > 0) {
      const selectedNode = info.node;
      setSelectedLocation(selectedNode.id);
      setSelectedLocationType(selectedNode.type);
      // Notify parent of selected location
      onLocationSelect(selectedNode.id, selectedNode.type);
    } else {
      // Clear selection if no keys are selected
      setSelectedLocation(null);
      setSelectedLocationType(null);
      onLocationSelect(null, null);
    }
  };

  // Initial fetch of locations
  const fetchLocations = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await axios.get(
        `${API_BASE_URL}/api/all-hierarchical-data`,
        {
          headers: { Accept: 'application/json' },
          withCredentials: true,
        },
      );
      if (!Array.isArray(response.data)) {
        setError(new Error('API returned non-array data'));
        setLoading(false);
        return;
      }
      setLocationsTree(transformDataToTree(response.data));
      setLoading(false);
    } catch (err) {
        if (err.response?.status === 401) {
          navigate('/login'); // React Router redirect
        } else {
          setError(err);
        }
        setLoading(false);
      }
  };

  useEffect(() => {
    fetchLocations();
  }, []);

  // Helper function to find and update node in tree
  const updateNodeInTree = (nodes, nodeId, updateFn) => {
    return nodes.map((node) => {
      if (String(node.id) === String(nodeId)) {
        return updateFn(node);
      }
      if (node.children) {
        return {
          ...node,
          children: updateNodeInTree(node.children, nodeId, updateFn),
        };
      }
      return node;
    });
  };

  // Helper function to add node to tree
  const addNodeToTree = (nodes, newNode) => {
    const NodeIcon =
      newNode.type === 'device'
        ? RadioReceiver
        : newNode.parent_id === null
          ? Folder
          : MapPin;
    const transformedNode = {
      ...newNode,
      key: String(newNode.id),
      title: newNode.name,
      children: [],
      icon: (
        <NodeIcon
          size={16}
          style={{
            color: '#F5EEDC',
            ...(NodeIcon === Folder && { fill: '#FFB433' }),
          }}
          className="mr-2"
        />
      ),
    };

    if (!newNode.parent_id) {
      return [...nodes, transformedNode];
    }

    return nodes.map((node) => {
      if (String(node.id) === String(newNode.parent_id)) {
        return {
          ...node,
          children: [...node.children, transformedNode],
        };
      }
      if (node.children) {
        return {
          ...node,
          children: addNodeToTree(node.children, newNode),
        };
      }
      return node;
    });
  };

  // Helper function to remove node from tree
  const removeNodeFromTree = (nodes, nodeId) => {
    // Log safely without stringifying React elements
    // console.log("Removing nodeId:", nodeId, "from nodes (length):", nodes.length);
    const result = nodes.reduce((acc, node) => {
      if (String(node.id) === String(nodeId)) {
        // console.log("Node found and removed - id:", node.id, "name:", node.name, "type:", node.type);
        return acc; // Skip the node to delete it
      }
      if (node.children) {
        return [
          ...acc,
          {
            ...node,
            children: removeNodeFromTree(node.children, nodeId),
          },
        ];
      }
      return [...acc, node];
    }, []);
    // console.log("Resulting tree length after removal:", result.length);
    return result;
  };

  // Socket.IO listeners for real-time updates
  useEffect(() => {
    if (!socket) return;

    socket.on('nodeCreated', (newNode) => {
      // console.log('nodeCreated received:', newNode);
      setLocationsTree((prevTree) => addNodeToTree(prevTree, newNode));
    });

    socket.on('nodeDeleted', ({ nodeId }) => {
      // console.log("nodeDeleted received for nodeId:", nodeId);
      const idToDelete = String(nodeId);
      setLocationsTree((prevTree) => removeNodeFromTree(prevTree, idToDelete));
    });

    socket.on('nodeUpdated', (updatedNode) => {
      // console.log('nodeUpdated received:', updatedNode);
      setLocationsTree((prevTree) =>
        updateNodeInTree(prevTree, updatedNode.id, (node) => {
          const NodeIcon =
            updatedNode.type === 'device'
              ? RadioReceiver
              : updatedNode.parent_id === null
                ? Folder
                : MapPin;
          return {
            ...node, // Preserve existing properties (including children)
            ...updatedNode, // Apply updates from the server
            key: String(updatedNode.id),
            title: updatedNode.name, // Ensure title reflects the new name
            icon: (
              <NodeIcon
                size={16}
                style={{
                  color: '#F5EEDC',
                  ...(NodeIcon === Folder && { fill: '#FFB433' }),
                }}
                className="mr-2"
              />
            ),
          };
        }),
      );
    });

    return () => {
      socket.off('nodeCreated');
      socket.off('nodeDeleted');
      socket.off('nodeUpdated');
    };
  }, [socket]);

  const findLocationById = (nodes, locationIdToFind) => {
    for (const loc of nodes) {
      if (String(loc.id) === String(locationIdToFind)) return loc;
      if (loc.children) {
        const foundInChildren = findLocationById(
          loc.children,
          locationIdToFind,
        );
        if (foundInChildren) return foundInChildren;
      }
    }
    return undefined;
  };

  const openAddLocationModal = (nodeType) => {
    setIsAddLocationModalOpen(true);
    setNewLocationNameInput('');
    setAddingNodeType(nodeType);
    setModalContextLocationId(selectedLocation);

    let contextLocationName = selectedLocation
      ? findLocationById(locationsTree, selectedLocation)?.name ||
        'Unknown Location'
      : 'Top-Level';
    setModalContextLocationName(contextLocationName);
    setModalContextLocationType(selectedLocationType);
  };

  const closeCreateDeviceModal = () => setIsCreateDeviceModalOpen(false);

  const handleCreateNode = () => {
    onCreateNodeFromSource({ x: 0, y: 0 });
    closeCreateDeviceModal();
  };

  const handleRightClick = (event, node) => {
    event.preventDefault();
    if (!node) return;

    setSelectedLocation(node.id);
    setSelectedLocationType(node.type);
    setRightClickedNode(node);

    const menuId =
      node.type === 'location'
        ? MENU_IDS.LOCATION
        : node.type === 'sublocation'
          ? MENU_IDS.SUBLOCATION
          : MENU_IDS.DEVICE;

    show({ event, id: menuId });
  };

  const closeAddLocationModal = () => {
    setIsAddLocationModalOpen(false);
    setAddingNodeType(null);
    setModalContextLocationId(null);
    setModalContextLocationType(null);
  };

 const handleAddLocationSubmit = async () => {
  if (newLocationNameInput.trim() === '') {
    toast.warning('Name cannot be empty.');
    return;
  }

  try {
    // Step 1: Fetch existing locations to check for duplicates
    const response = await axios.get(`${API_BASE_URL}/api/all-hierarchical-data`, {
      headers: { Accept: 'application/json' },
      withCredentials: true,
    });

    const existingLocations = response.data;
    const isDuplicate = existingLocations.some(
      (loc) =>
        loc.name.toLowerCase() === newLocationNameInput.trim().toLowerCase() &&
        (loc.type === 'location'),
    );

    if (isDuplicate) {
      toast.warn(
        `A ${addingNodeType === 'location' ? 'Location' : 'Sublocation'} with this name already exists.`,
      );
      return;
    }

    // Step 2: Proceed with creating the new location
    const payload = {
      name: newLocationNameInput,
      type: addingNodeType,
      parent_id: modalContextLocationId,
    };
    await axios.post(`${API_BASE_URL}/api/locations`, payload, {
      headers: { 'Content-Type': 'application/json' },
      withCredentials: true,
    });
    closeAddLocationModal();
    toast.success(
      `${addingNodeType} "${newLocationNameInput}" added successfully`,
    );
  } catch (error) {
    console.error('Error adding location:', error);
    if (error.response?.status === 409) {
      toast.warn(
        `A ${addingNodeType === 'location' ? 'Location' : 'Sublocation'} with this name already exists.`,
      );
    }else {
      toast.error(
        `Failed to add ${addingNodeType === 'location' ? 'location' : 'sublocation'}.`,
      );
    }
  }
};

  const handleNewLocationNameInputChange = (e) =>
    setNewLocationNameInput(e.target.value);

  const handleRenameSubmit = async () => {
    if (newName.trim() === '') {
      toast.warning('Name cannot be empty.');
      setRenamingLocation(null);
      return;
    }
    try {
      await axios.patch(
        `${API_BASE_URL}/api/hierarchical-data/${renamingLocation}`,
        { name: newName },
        {
          headers: { 'Content-Type': 'application/json' },
          withCredentials: true,
        },
      );
      toast.success('Location renamed successfully');
  
      // Add this: Locally update the tree
      setLocationsTree((prevTree) =>
        updateNodeInTree(prevTree, renamingLocation, (node) => ({
          ...node,
          name: newName,
          title: newName, // Update both name and title for consistency
        })),
      );
  
      setRenamingLocation(null); // Reset on success
    } catch (error) {
      console.error('Error updating node:', error);
      if (error.response?.status === 409) {
        toast.warn(
          `A name with this ${selectedLocationType === 'device' ? 'Device' : 'Location'} already exists.`,
        );
      } else {
        console.error('Failed to update node.');
      }
      setRenamingLocation(null); // Reset on error
    }
  };

const deleteLocation = async () => {
  if (privilegeLevel == "LP") {
    toast.warn('Requires High privileges to perform this action. Contact Admin.');
    return;
  }

  const location = findLocationById(locationsTree, selectedLocation);
  if (location.children && location.children.length > 0) {
    toast.warning('Cannot delete this location because it contains child nodes.');
    return;
  }

  setShowDeleteModal(true); // open modal instead of window.prompt
};


const handleConfirmDelete = async () => {
  if (!deleteUserId || !deletePassword) {
    toast.warning('User ID and Password are required.');
    return;
  }
  try {
    await axiosNoIntercept.delete(`/api/hierarchical-data/${selectedLocation}`, {
      data: { userId: deleteUserId, password: deletePassword },
    });
    toast.success('Location deleted successfully');
    setShowDeleteModal(false);
    setDeleteUserId('');
    setDeletePassword('');
  } catch (error) {
    console.error('Error deleting location:', error);
    if (error.response?.status === 401) {
      toast.error(error.response.data.message || 'Invalid User ID or password.');
    } else if (error.response?.status === 404) {
      toast.error(error.response.data.error || 'Location not found.');
    } else if (error.response?.status === 409) {
      toast.error(error.response.data.error || 'Cannot delete due to dependent records.');
    } else if (error.response?.status === 403) {
      toast.error(error.response.data.error || 'Invalid Credentials..');
    } else {
      toast.error('Failed to delete location.');
    }
  }
};

  const renameLocation = () => {

    if(privilegeLevel == "LP") {
      toast.warn('Requires High privileges to perform this action. Contact Admin.');
    return;
    }

    setRenamingLocation(selectedLocation);
    setNewName(findLocationById(locationsTree, selectedLocation)?.name || '');
  };

  const handleRenameChange = (e) => setNewName(e.target.value);

  const handleEmptySpaceRightClick = (e) => {
  const isNode = e.target.closest('.rc-tree-node-content-wrapper');
  if (isNode) return;

  const rootNode = locationsTree.find((node) => node.parent_id === null);
  if (!rootNode) {
    toast.error('Root node not found.');
    return;
  }

  setSelectedLocation(rootNode.id);
  setSelectedLocationType(rootNode.type);
  setRightClickedNode(rootNode);

  show({ event: e, id: MENU_IDS.LOCATION });
};

  const renderTitle = (nodeData) => {
    if (renamingLocation === nodeData.id) {
      return (
        <input
          type="text"
          value={newName}
          onChange={handleRenameChange}
          onBlur={handleRenameSubmit}
          onKeyDown={(e) => e.key === 'Enter' && handleRenameSubmit()}
          autoFocus
          className="border rounded bg-white w-32 text-sm"
          style={{
            color: 'white',
            height: '20px', // Matches typical tree node height
            padding: '0 4px', // Minimal padding, horizontal only
            lineHeight: '20px', // Ensures text aligns vertically
            boxSizing: 'border-box', // Includes border in height calculation
            backgroundColor: '#006A71',
          }}
        />
      );
    }
    return <span style={{ color: '#FDFAF6' }}>{nodeData.title}</span>;
  };

  return (
    <div className="h-full p-2 relative bg-[#006A71] "
     onContextMenu={handleEmptySpaceRightClick} 
     >
      <style>{treeStyles}</style>
      {loading && <div style={{ color: '#FDFAF6' }}>Loading locations...</div>}
      {error && <div style={{ color: '#red-500' }}>Error: {error.message}</div>}
      {!loading && !error && (
        <Tree
          ref={treeRef}
          treeData={locationsTree}
          showLine
          showIcon
          defaultExpandAll
          onRightClick={({ event, node }) => handleRightClick(event, node)}
          titleRender={renderTitle}
          onSelect={handleSelect} // Add onSelect handler
          selectedKeys={selectedLocation ? [selectedLocation] : []}
        />
      )}

      <Menu id={MENU_IDS.LOCATION}>
       
        <Item onClick={() =>{
          if(privilegeLevel=="LP"){
            toast.warning('Requires High privileges to perform this action. Contact Admin.');
            return; 
          }
          openAddLocationModal('location')}}>
          <MapPin size={14} className="mr-2" />Add Location
        </Item>

        {rightClickedNode?.parent_id !== null && (
        <>
          <Item onClick={renameLocation}>
            <Edit size={14} className="mr-2" /> Rename
          </Item>
          <Item onClick={deleteLocation}>
            <MinusCircle size={14} className="mr-2" /> Delete
          </Item>
        </>
         )}
         
      </Menu>

      <AddLocationModal
        isOpen={isAddLocationModalOpen}
        onClose={closeAddLocationModal}
        onSubmit={handleAddLocationSubmit}
        newLocationNameInput={newLocationNameInput}
        handleNewLocationNameInputChange={handleNewLocationNameInputChange}
        contextLocationId={modalContextLocationId}
        contextLocationType={modalContextLocationType}
        contextLocationName={modalContextLocationName}
      />
      <CreateDeviceModal
        showModal={isCreateDeviceModalOpen}
        closeModal={closeCreateDeviceModal}
        nodeName={nodeName}
        setNodeName={setNodeName}
        ipAddress={ipAddress}
        setIpAddress={setIpAddress}
        community={community}
        setCommunity={setCommunity}
        state={state}
        setState={setState}
        type={type}
        setType={setType}
        handleCreateNode={handleCreateNode}
      />

      {showDeleteModal && (
        <div className="fixed inset-0 bg-transparent backdrop-blur-xs flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 relative animate-fadeIn">
            <button
              onClick={() => setShowDeleteModal(false)}
              className="absolute top-3 right-3 text-gray-500 hover:text-gray-700"
            >
              <X size={20} />
            </button>
            <h3 className="text-lg font-semibold text-gray-800 mb-3">Confirm Location Deletion</h3>
            <p className="text-sm text-gray-700 mb-4">
              Please enter your credentials to confirm deletion of this location.
            </p>
            <div className="space-y-3 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">User ID</label>
                <input
                  type="text"
                  value={deleteUserId}
                  onChange={(e) => setDeleteUserId(e.target.value)}
                  className="w-full border border-gray-300 rounded-md px-3 text-black py-2 text-sm focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
                  placeholder="Enter User ID"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                <input
                  type="password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  className="w-full border border-gray-300 rounded-md text-black px-3 py-2 text-sm focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
                  placeholder="Enter Password"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100 hover:shadow-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-md bg-red-600 text-white hover:bg-red-700 hover:shadow-md cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default TreeView;
