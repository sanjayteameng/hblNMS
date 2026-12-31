/////Edit node 
import React, { useRef, useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import Draggable from 'react-draggable';
import { API_BASE_URL } from '../config';
import { toast } from 'react-toastify';
import { AlertCircle, Loader2, RefreshCw, X } from 'lucide-react';
import { getDeviceTypes, getModelsForDeviceType } from '../utils/deviceCatalog';

const buildStaticNodeAttributes = (nodeData) => {
  const ipAddress = nodeData?.ip_address || '';
  const ipParts = ipAddress.split('.');
  const gateway = ipParts.length === 4 ? `${ipParts[0]}.${ipParts[1]}.${ipParts[2]}.1` : '192.168.1.1';

  return {
    subnet: '255.255.255.0',
    gateway,
    mac: '00:11:22:33:44:55',
    snmpCommunity: nodeData?.community || 'public',
    snmpContact: 'Development Contact',
    snmpLocation: 'Development Lab',
    systemName: nodeData?.device_model || nodeData?.model || 'Demo Device',
    managerIp: ipAddress,
  };
};

const EditNodeAttributes = ({ showModal, closeModal, nodeData, setNodeData }) => {
  const modalRef = useRef(null);

  const [formData, setFormData] = useState({
    name: '',
    deviceType: '',
    model: '',
    ipAddress: '',
    subnet: '',
    gateway: '',
    mac: '',
    snmpCommunity: '',
    snmpContact: '',
    snmpLocation: '',
    systemName: '',
    managerIp: '',
    division_name: '',
  });

  const [errors, setErrors] = useState([]);
  const [highlightedFields, setHighlightedFields] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isMockMode, setIsMockMode] = useState(false);

  const modelOptions = useMemo(() => {
    const opts = getModelsForDeviceType(formData.deviceType);
    if (opts.length > 0) return opts;
    return formData.model ? [formData.model] : [];
  }, [formData.deviceType, formData.model]);

  const deviceTypeOptions = useMemo(() => {
    const types = getDeviceTypes();
    if (types.includes(formData.deviceType)) return types;
    return formData.deviceType ? [formData.deviceType, ...types] : types;
  }, [formData.deviceType]);

  useEffect(() => {
    if (!showModal || !nodeData) return;

    setFormData({
      name: nodeData.name || '',
      deviceType: nodeData.type || nodeData.device_type || '',
      model: nodeData.model || nodeData.device_model || '',
      ipAddress: nodeData.ip_address || '',
      subnet: '',
      gateway: '',
      mac: '',
      snmpCommunity: nodeData.community || '',
      snmpContact: '',
      snmpLocation: '',
      systemName: '',
      managerIp: '',
      division_name: nodeData.division_name || '',
    });

    setErrors([]);
    setHighlightedFields([]);
    setIsMockMode(false);
    void fetchFromDevice();
  }, [showModal, nodeData]);

  const dismissError = () => {
    setErrors([]);
    setHighlightedFields([]);
  }; 

  const fetchFromDevice = async () => {
    if (!nodeData?.ip_address || !nodeData?.community || !nodeData?.model) return;

    setIsLoading(true);
    try {
      const requestPayloads = [
        {
          ip: nodeData.ip_address,
          community: nodeData.community,
          deviceType: nodeData.model,
          category: 'station_info',
          oidKeys: ['Subnetmask', 'Gateway', 'Macaddress', 'snmpCommunity','Contact', 'Location', 'System_Name', 'Manager_IP'],
        },
      ];

      const [stationInfoRes] = await Promise.all(
        requestPayloads.map((payload) =>
          axios.post(`${API_BASE_URL}/api/snmp/get-data`, payload, { withCredentials: true }),
        ),
      );

      if (stationInfoRes.data?.mockMode === 1) {
        const staticValues = buildStaticNodeAttributes(nodeData);
        setFormData((prev) => ({ ...prev, ...staticValues }));
        setIsMockMode(true);
        return;
      }

      const stationInfo = stationInfoRes.data?.results ?? {};

      setFormData((prev) => ({
        ...prev,
        subnet: stationInfo.Subnetmask || '',
        gateway: stationInfo.Gateway || '',
        mac: stationInfo.Macaddress || '',
        snmpCommunity: stationInfo.snmpCommunity || prev.snmpCommunity || '',
        snmpContact: stationInfo.Contact || '',
        snmpLocation: stationInfo.Location || '',
        systemName: stationInfo.System_Name || '',
        managerIp: stationInfo.Manager_IP || '',
      }));
      setIsMockMode(false);
    } catch (err) {
      setIsMockMode(false);
      toast.error(err.response?.data?.error || 'Failed to fetch configuration');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await fetchFromDevice();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'deviceType') {
      setFormData((prev) => {
        const next = { ...prev, deviceType: value };
        const nextModels = getModelsForDeviceType(value);
        if (nextModels.length > 0 && !nextModels.includes(next.model)) {
          next.model = '';
        }
        return next;
      });
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
    setErrors([]);
    setHighlightedFields([]);
  };

  const handleSave = async () => {
    const newErrors = [];
    const newHighlighted = [];

    if (!formData.name.trim()) {
      newErrors.push('Node name is required.');
      newHighlighted.push('name');
    }
    if (!formData.deviceType) {
      newErrors.push('Device Type is required.');
      newHighlighted.push('deviceType');
    }
    if (!formData.model) {
      newErrors.push('Model is required.');
      newHighlighted.push('model');
    }
    if (!formData.ipAddress) {
      newErrors.push('IP address is required.');
      newHighlighted.push('ipAddress');
    }
    if (!formData.snmpCommunity.trim()) {
      newErrors.push('SNMP community is required.');
      newHighlighted.push('snmpCommunity');
    }

    if (newErrors.length > 0) {
      setErrors(newErrors);
      setHighlightedFields(newHighlighted);
      return;
    }

    setIsSaving(true);
    try {
      const stationInfoOps = [
        { oidKey: 'stationIP', value: formData.ipAddress, type: 'string' },
        { oidKey: 'Subnetmask', value: formData.subnet, type: 'string' },
        { oidKey: 'Gateway', value: formData.gateway, type: 'string' },
        { oidKey: 'Contact', value: formData.snmpContact, type: 'string' },
        { oidKey: 'Location', value: formData.snmpLocation, type: 'string' },
        { oidKey: 'System_Name', value: formData.systemName, type: 'string' },
        { oidKey: 'Manager_IP', value: formData.managerIp, type: 'string' },
        { oidKey: 'snmpCommunity', value: formData.snmpCommunity, type: 'string' },
      ].filter((op) => String(op.value ?? '').trim() !== '');

      await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ip: nodeData.ip_address,
          community: nodeData.community,
          deviceType: formData.model,
          category: 'station_info',
          operations: stationInfoOps,
        },
        { withCredentials: true },
      );

      const updatePayload = {
        name: formData.name.trim(),
        division_name: formData.division_name,
        device_type: formData.deviceType,
        model: formData.model,
        station_ip: formData.ipAddress,
        community: formData.snmpCommunity.trim(),
      };

      await axios.patch(`${API_BASE_URL}/api/hierarchical-data/${nodeData.id}`, updatePayload, {
        withCredentials: true,
      });

      setNodeData((prev) => ({
        ...prev,
        ...updatePayload,
        type: updatePayload.device_type,
        ip_address: updatePayload.station_ip,
      }));

      toast.success('Node updated successfully');
      closeModal();
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to update node';
      toast.error(msg);
      setErrors([msg]);
    } finally {
      setIsSaving(false);
    }
  };

  if (!showModal || !nodeData) return null;

  return (
    <Draggable handle=".modal-header" cancel=".modal-body, .no-drag" bounds="body" nodeRef={modalRef}>
      <div
        ref={modalRef}
        className="fixed bg-white shadow-sm w-full max-w-[420px] border border-gray-200 rounded-md z-100"
        style={{ left: '50%', top: '100px', transform: 'translateX(-50%)' }}
      >
        {/* Header */}
        <div className="modal-header flex justify-between items-center bg-[#117F8D] px-3 py-2 border-b border-blue-200 cursor-move">
          <h1 className="text-[15px] font-semibold text-white">
            Edit Node Attributes: {formData.name || nodeData.name || 'Node'}
          </h1>
          <div className="flex items-center gap-1 no-drag">
            <button
              onClick={handleRefresh}
              className={`p-1.5 rounded-sm bg-green-600 hover:bg-green-700 hover:shadow-sm transition-colors cursor-pointer ${
                isRefreshing ? 'opacity-50 cursor-not-allowed' : ''
              }`}
              disabled={isRefreshing || isLoading}
              aria-label="Refresh node attributes"
              title="Refresh node attributes"
              type="button"
            >
              <RefreshCw size={14} className="text-white" />
            </button>
            <button
              onClick={closeModal}
              className="p-1.5 rounded-sm bg-red-600 hover:bg-red-700 hover:shadow-sm transition-colors cursor-pointer"
              aria-label="Close modal"
              title="Close modal"
              type="button"
            >
              <X size={14} className="text-white" />
            </button>
          </div>
        </div>

        {/* Errors */}
        {errors.length > 0 && (
          <div className={`sticky top-0 z-20 bg-red-50 border-b border-red-200 px-2 py-1.5 shadow-sm ${errors.length > 3 ? 'max-h-[60px] overflow-y-auto' : ''}`}>
            <div className="flex justify-between items-start">
              <div className="space-y-0.5">
                {errors.map((error, index) => (
                  <p key={index} className="text-red-500 text-xs font-medium flex items-center">
                    <AlertCircle size={12} className="mr-1" />
                    {error}
                  </p>
                ))}
              </div>
              <button onClick={dismissError} className="text-xs text-red-600 hover:text-red-800 font-medium cursor-pointer ml-3 no-drag">
                Dismiss
              </button>
            </div>
          </div>
        )}

        {isMockMode && (
          <div className="sticky top-0 z-10 bg-yellow-50 border-b border-orange-200 px-3 py-1 shadow-sm flex items-center gap-1">
            <p className="text-[11px] font-medium text-yellow-800">
              Mock mode is active. Showing static values.
            </p>
          </div>
        )}

        <div className="modal-body p-2.5 grid grid-cols-2 gap-2 min-h-[280px] relative">
{isLoading ? (
  <div className="absolute inset-0 flex items-center justify-center bg-white">
    <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent"></div>
  </div>
) : (
            <>
              <div className="col-span-2 bg-blue-50 shadow-sm rounded-md p-2">
                <div className="space-y-1">
                  <Field label="Node name:" name="name" value={formData.name} onChange={handleChange} highlighted={highlightedFields.includes('name')} />

                  <Field
                    label="Device Type:"
                    name="deviceType"
                    value={formData.deviceType}
                    onChange={handleChange}
                    highlighted={highlightedFields.includes('deviceType')}
                    type="select"
                    options={deviceTypeOptions}
                    placeholderOption="Select Type"
                  />

                  <Field
                    label="Model:"
                    name="model"
                    value={formData.model}
                    onChange={handleChange}
                    highlighted={highlightedFields.includes('model')}
                    type="select"
                    options={modelOptions}
                    placeholderOption="Select Model"
                  />

                  {/* Now non-editable labels */}
                  <Field label="IP address:" name="ipAddress" value={formData.ipAddress} readOnly />
                  {/* <Field label="Subnet:" name="subnet" value={formData.subnet} readOnly />
                  <Field label="Gateway:" name="gateway" value={formData.gateway} readOnly />

                  <Field label="MAC:" name="mac" value={formData.mac} readOnly /> */}

                  <Field
                    label="SNMP community:"
                    name="snmpCommunity"
                    value={formData.snmpCommunity}
                    onChange={handleChange}
                    highlighted={highlightedFields.includes('snmpCommunity')}
                    placeholder="public"
                  />

                  {/* <Field label="SNMP Contact:" name="snmpContact" value={formData.snmpContact} onChange={handleChange} />
                  <Field label="SNMP Location:" name="snmpLocation" value={formData.snmpLocation} onChange={handleChange} />
                  <Field label="Systemname:" name="systemName" value={formData.systemName} onChange={handleChange} /> */}
                  <Field label="Manager IP:" name="managerIp" value={formData.managerIp} onChange={handleChange} placeholder="192.168.1.10" />
                </div>
              </div>

              <div className="col-span-2 flex justify-end gap-2 no-drag pt-1">
                <button onClick={closeModal} disabled={isSaving} className="cursor-pointer px-3 py-1 text-xs font-semibold text-white bg-red-600 rounded-sm hover:bg-red-700 disabled:opacity-50">
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className={`cursor-pointer px-3 py-1 text-xs font-semibold text-white rounded-sm hover:shadow-sm transition-colors flex items-center gap-1.5 ${
                    isSaving ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  {isSaving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </Draggable>
  );
};

/* Updated Field Component */
const Field = ({
  label,
  name,
  value,
  onChange,
  readOnly = false,
  placeholder,
  highlighted = false,
  type = 'text',
  options = [],
  placeholderOption,
}) => {
  const baseClass = `w-full border px-2 py-1 rounded text-[13px] bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 ${
    highlighted ? 'border-red-500' : 'border-gray-200'
  }`;

  if (readOnly) {
    return (
      <div className="flex items-center gap-1.5">
        <label className="w-[36%] text-[11px] font-medium text-right text-gray-700" htmlFor={name}>
          {label}
        </label>
        <div className="w-[44%]">
          <div className="px-2 py-1.5 bg-gray-50 border border-gray-200 rounded text-[13px] text-gray-700">
            {value || '—'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <label className="w-[36%] text-[11px] font-medium text-right text-gray-700" htmlFor={name}>
        {label}
      </label>

      <div className="w-[44%]">
        {type === 'select' ? (
          <select
            name={name}
            id={name}
            value={value || ''}
            onChange={onChange}
            className={baseClass}
          >
            <option value="">{placeholderOption || 'Select'}</option>
            {options.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        ) : (
          <input
            type="text"
            name={name}
            id={name}
            value={value || ''}
            onChange={onChange}
            className={baseClass}
            placeholder={placeholder}
          />
        )}
      </div>
    </div>
  );
};

export default EditNodeAttributes;