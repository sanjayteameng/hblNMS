import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from '../../../../config';

const STREAM_OPTIONS = Array.from({ length: 8 }, (_, i) => ({
  value: `E1_STREAM_${i + 1}`,
  label: `E1 Stream${i + 1}`,
}));

const CHANNEL_COUNTS_BY_CARD = {
  'Scada Eth': 31,
  FXO: 10,
  FXS: 10,
  'E&M': 8,
  '4 E&M': 4,
  '4FXO-4FXS': 8,
  '4E&M QUAD': 8,
  '2E1': 8,
  RS232: 8,
  ETH: 31,
  'V.35': 31,
  'No Card': 31,
};

const TIME_SLOTS = Array.from({ length: 32 }, (_, i) => `TS${i}`);
const SLOT_INFO_KEYS = Array.from({ length: 8 }, (_, i) => `slot${i + 1}_info`);

const STREAM_VALUE_MAP = {
  E1_STREAM_1: 1,
  E1_STREAM_2: 2,
  E1_STREAM_3: 3,
  E1_STREAM_4: 4,
  E1_STREAM_5: 5,
  E1_STREAM_6: 6,
  E1_STREAM_7: 7,
  E1_STREAM_8: 8,
};

const CARD_TYPE_MAP = {
  1: 'Scada Eth',
  2: '4FXO-4FXS',
  3: '4 E&M',
  4: '4E&M QUAD',
  9: 'V.35',
  10: 'ETH',
  11: 'FXO',
  12: 'FXS',
  13: 'E&M',
  14: 'RS232',
  15: 'No Card',
};

function createDefaultRows() {
  return TIME_SLOTS.map((timeSlot) => ({
    timeSlot,
    slot: '-',
    card: 'N/A',
    channel: '-',
  }));
}

function getCardTypeBySlotInfo(slotInfoValue) {
  const cardValue = Number(slotInfoValue);
  return CARD_TYPE_MAP[cardValue] || 'N/A';
}

function parseTimeslotInput(value) {
  if (value === '') return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : Number.NaN;
}

const TimeSlotMapping = () => {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get('node') || '';
  const [nodeDetails, setNodeDetails] = useState(null);
  const [isNodeLoading, setIsNodeLoading] = useState(false);
  const [isMappingLoading, setIsMappingLoading] = useState(false);
  const [selectedStream, setSelectedStream] = useState('');
  const [rows, setRows] = useState(() => createDefaultRows());
  const [operationError, setOperationError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [slotInfoCache, setSlotInfoCache] = useState({});
  const [overlayMessage, setOverlayMessage] = useState('');
  const [overlayProgress, setOverlayProgress] = useState(0);
  const [confirmState, setConfirmState] = useState({ open: false, action: null });
  const [mappingConfig, setMappingConfig] = useState({
    startTimeslot: '',
    endTimeslot: '',
    destination: '',
    channel: '',
  });
  const [touchedFields, setTouchedFields] = useState({
    startTimeslot: false,
    endTimeslot: false,
    destination: false,
    channel: false,
  });

  useEffect(() => {
    if (!nodeDetails || !selectedStream) return;
    loadMappingFromDevice();
  }, [selectedStream, nodeDetails]);

  useEffect(() => {
    setMappingConfig({
      startTimeslot: '',
      endTimeslot: '',
      destination: '',
      channel: '',
    });
    setTouchedFields({
      startTimeslot: false,
      endTimeslot: false,
      destination: false,
      channel: false,
    });
  }, [selectedStream]);

  const destinationOptions = useMemo(() => {
    const e1PortOptions = Array.from({ length: 8 }, (_, index) => ({
      value: String(index + 1),
      slotValue: index + 1,
      slotLabel: `E1_P${index + 1}`,
      cardKey: 'No Card',
      cardLabel: 'N/A',
      label: `E1_P${index + 1} - N/A`,
    }));

    const slotOptions = Array.from({ length: 8 }, (_, index) => {
      const slotNumber = index + 1;
      const cardType = getCardTypeBySlotInfo(slotInfoCache[`slot${slotNumber}_info`]);

      return {
        value: String(slotNumber + 8),
        slotValue: slotNumber + 8,
        slotLabel: `Slot${slotNumber}`,
        cardKey: cardType === 'N/A' ? 'No Card' : cardType,
        cardLabel: cardType,
        label: `Slot${slotNumber} - ${cardType}`,
      };
    });

    return [...e1PortOptions, ...slotOptions];
  }, [slotInfoCache]);

  const selectedDestinationOption = useMemo(
    () => destinationOptions.find((option) => option.value === mappingConfig.destination) || null,
    [destinationOptions, mappingConfig.destination],
  );

  const validationErrors = useMemo(() => {
    const errors = {};

    const startValue = parseTimeslotInput(mappingConfig.startTimeslot);
    const endValue = parseTimeslotInput(mappingConfig.endTimeslot);
    const channelValue = parseTimeslotInput(mappingConfig.channel);

    if (mappingConfig.startTimeslot !== '') {
      if (Number.isNaN(startValue) || startValue < 1 || startValue > 31) {
        errors.startTimeslot = 'Start Timeslot must be between 1 and 31.';
      }
    }

    if (mappingConfig.endTimeslot !== '') {
      if (Number.isNaN(endValue) || endValue < 1 || endValue > 31) {
        errors.endTimeslot = 'End Timeslot must be between 1 and 31.';
      } else if (!Number.isNaN(startValue) && startValue >= 1 && startValue <= 31 && endValue < startValue) {
        errors.endTimeslot = 'End Timeslot must be greater than or equal to Start Timeslot.';
      }
    }

    if (!mappingConfig.destination) {
      errors.destination = 'Please select a destination.';
    }

    if (mappingConfig.channel !== '') {
      const maxChannels = CHANNEL_COUNTS_BY_CARD[selectedDestinationOption?.cardKey] || 0;
      if (Number.isNaN(channelValue) || channelValue < 1 || channelValue > maxChannels) {
        errors.channel = maxChannels > 0
          ? `Channel must be between 1 and ${maxChannels}${selectedDestinationOption?.cardLabel ? ` for ${selectedDestinationOption.cardLabel}` : ''}.`
          : 'Please select a valid destination before entering a channel.';
      }
    }

    return errors;
  }, [mappingConfig, selectedDestinationOption]);

  const isConfigComplete = Boolean(
    selectedStream &&
      mappingConfig.startTimeslot !== '' &&
      mappingConfig.endTimeslot !== '' &&
      mappingConfig.destination &&
      mappingConfig.channel !== '',
  );

  const isUpdateDisabled =
    isSaving ||
    isClearing ||
    isMappingLoading ||
    !selectedStream ||
    !isConfigComplete ||
    Object.keys(validationErrors).length > 0;

  const loadMappingFromDevice = async ({ startProgress = 8, startMessage = 'Preparing device stream for mapping load...' } = {}) => {
    const progressSpan = 100 - startProgress;
    const setRangedProgress = (fraction) => {
      const normalized = Math.max(0, Math.min(1, fraction));
      setOverlayProgress(startProgress + Math.round(normalized * progressSpan));
    };

    try {
      setIsMappingLoading(true);
      setOperationError('');
      setOverlayProgress(startProgress);
      setOverlayMessage(startMessage);
      const streamValue = STREAM_VALUE_MAP[selectedStream];

      if (!streamValue) {
        setOperationError('Invalid stream selected.');
        return;
      }

      await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ip: nodeDetails.ip_address,
          community: nodeDetails.community,
          deviceType: nodeDetails.device_model,
          category: 'timeslot_mapping',
          operations: [
            {
              oidKey: 'select_stream',
              value: streamValue,
              type: 'integer',
            },
          ],
        },
        { withCredentials: true },
      );

      setRangedProgress(0.1);
      setOverlayMessage('Reading slot card information...');

      const slotInfoRes = await axios.post(
        `${API_BASE_URL}/api/snmp/get-data`,
        {
          ip: nodeDetails.ip_address,
          community: nodeDetails.community,
          deviceType: nodeDetails.device_model,
          category: 'timeslot_mapping',
          oidKeys: SLOT_INFO_KEYS,
        },
        { withCredentials: true },
      );

      const slotInfoCacheData = slotInfoRes.data?.results || {};
      setSlotInfoCache(slotInfoCacheData);
      setOverlayMessage('Loading time slot mappings from device...');
      const loadedRows = [];

      for (let ts = 0; ts <= 31; ts++) {
        await axios.post(
          `${API_BASE_URL}/api/snmp/set`,
          {
            ip: nodeDetails.ip_address,
            community: nodeDetails.community,
            deviceType: nodeDetails.device_model,
            category: 'timeslot_mapping',
            operations: [
              {
                oidKey: 'time_slot',
                value: ts,
                type: 'integer',
              },
            ],
          },
          { withCredentials: true },
        );

        const getRes = await axios.post(
          `${API_BASE_URL}/api/snmp/get-data`,
          {
            ip: nodeDetails.ip_address,
            community: nodeDetails.community,
            deviceType: nodeDetails.device_model,
            category: 'timeslot_mapping',
            oidKeys: ['select_slot', 'dest_channel'],
          },
          { withCredentials: true },
        );

        const result = getRes.data?.results || {};
        const selectSlot = Number(result.select_slot);
        const destChannel = result.dest_channel ? String(result.dest_channel) : '-';

        let slot = '-';
        let card = 'N/A';

        if (selectSlot >= 1 && selectSlot <= 8) {
          slot = `E1_P${selectSlot}`;
        } else if (selectSlot >= 9 && selectSlot <= 16) {
          const slotNumber = selectSlot - 8;
          slot = `Slot${slotNumber}`;
          card = getCardTypeBySlotInfo(slotInfoCacheData[`slot${slotNumber}_info`]);
        }

        loadedRows.push({
          timeSlot: `TS${ts}`,
          slot,
          card,
          channel: destChannel,
        });

        setRangedProgress(0.18 + (((ts + 1) / 32) * 0.82));
        setOverlayMessage(`Loading mapping from device... TS${ts} of TS31`);
      }

      setRows(loadedRows);
      setOverlayMessage('Time slot mapping loaded successfully.');
    } catch (err) {
      console.error(err);
      setOperationError(err?.response?.data?.error || 'Failed to load time slot mapping');
    } finally {
      setIsMappingLoading(false);
      setOverlayProgress(0);
      setOverlayMessage('');
    }
  };

  const handleConfigChange = (field, value) => {
    setOperationError('');
    setTouchedFields((prev) => ({
      ...prev,
      [field]: true,
    }));
    setMappingConfig((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSave = async () => {
    if (isUpdateDisabled) {
      setTouchedFields({
        startTimeslot: true,
        endTimeslot: true,
        destination: true,
        channel: true,
      });
      return;
    }
    setConfirmState({ open: true, action: 'save' });
  };

  const handleClear = async () => {
    if (!selectedStream || isClearing || isSaving || isMappingLoading) {
      return;
    }
    setConfirmState({ open: true, action: 'clear' });
  };

  const runSave = async () => {
    setOperationError('');
    setOverlayProgress(8);
    setOverlayMessage('Updating mapping configuration on device...');
    setIsSaving(true);

    try {
      const streamValue = STREAM_VALUE_MAP[selectedStream];
      const operations = [
        {
          oidKey: 'select_stream_save',
          value: streamValue,
          type: 'integer',
        },
        {
          oidKey: 'time_slot_start',
          value: Number(mappingConfig.startTimeslot),
          type: 'integer',
        },
        {
          oidKey: 'time_slot_end',
          value: Number(mappingConfig.endTimeslot),
          type: 'integer',
        },
        {
          oidKey: 'select_slot_save',
          value: Number(mappingConfig.destination),
          type: 'integer',
        },
        {
          oidKey: 'dest_channel_save',
          value: Number(mappingConfig.channel),
          type: 'integer',
        },
        {
          oidKey: 'map_unmap',
          value: 1,
          type: 'integer',
        },
      ];

      await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ip: nodeDetails.ip_address,
          community: nodeDetails.community,
          deviceType: nodeDetails.device_model,
          category: 'timeslot_mapping',
          operations,
        },
        { withCredentials: true },
      );

      setOverlayProgress(78);
      setOverlayMessage('Mapping updated successfully. Fetching latest configuration from device...');

      await loadMappingFromDevice({
        startProgress: 78,
        startMessage: 'Mapping updated successfully. Fetching latest configuration from device...',
      });
    } catch (err) {
      console.error(err);
      setOperationError(err?.response?.data?.error || 'Failed to update time slot mapping');
    } finally {
      setIsSaving(false);
      setOverlayProgress(0);
      setOverlayMessage('');
      setConfirmState({ open: false, action: null });
    }
  };

  const runClear = async () => {
    setOperationError('');
    setOverlayProgress(10);
    setOverlayMessage('Clearing mapping from device...');
    setIsClearing(true);

    try {
      const streamValue = STREAM_VALUE_MAP[selectedStream];

      await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ip: nodeDetails.ip_address,
          community: nodeDetails.community,
          deviceType: nodeDetails.device_model,
          category: 'timeslot_mapping',
          operations: [
            {
              oidKey: 'select_stream_save',
              value: streamValue,
              type: 'integer',
            },
          ],
        },
        { withCredentials: true },
      );

      setOverlayProgress(35);
      setOverlayMessage('Removing mapped time slots from device...');

      await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ip: nodeDetails.ip_address,
          community: nodeDetails.community,
          deviceType: nodeDetails.device_model,
          category: 'timeslot_mapping',
          operations: [
            {
              oidKey: 'time_slot_start',
              value: 1,
              type: 'integer',
            },
            {
              oidKey: 'time_slot_end',
              value: 31,
              type: 'integer',
            },
            {
              oidKey: 'map_unmap',
              value: 2,
              type: 'integer',
            },
          ],
        },
        { withCredentials: true },
      );

      setOverlayProgress(72);
      setOverlayMessage('Clear successful. Fetching latest configuration from device...');

      await loadMappingFromDevice({
        startProgress: 72,
        startMessage: 'Clear successful. Fetching latest configuration from device...',
      });
    } catch (err) {
      console.error(err);
      setOperationError(err?.response?.data?.error || 'Failed to clear mapping.');
    } finally {
      setIsClearing(false);
      setOverlayProgress(0);
      setOverlayMessage('');
      setConfirmState({ open: false, action: null });
    }
  };

  useEffect(() => {
    const fetchNode = async () => {
      if (!nodeId) {
        setNodeDetails(null);
        return;
      }
      setIsNodeLoading(true);
      try {
        const res = await axios.get(`${API_BASE_URL}/api/hierarchical-data/${nodeId}`, {
          withCredentials: true,
        });
        setNodeDetails(res.data);
        setOperationError('');
      } catch (error) {
        setNodeDetails(null);
        setOperationError('Failed to fetch node details.');
      } finally {
        setIsNodeLoading(false);
      }
    };

    void fetchNode();
  }, [nodeId]);

  const showOverlay = isMappingLoading || isSaving || isClearing;
  const overlayTitle = isSaving
    ? 'Saving And Reloading Mapping'
    : isClearing
      ? 'Clearing And Reloading Mapping'
      : 'Loading Time Slot Mapping';
  const overlayFallbackMessage = isSaving
    ? 'Writing configuration to device...'
    : isClearing
      ? 'Clearing mapping from device...'
      : 'Reading stream configuration from device...';

  return (
    <div className="p-4">
      {showOverlay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm">
          <div className="w-[520px] max-w-[92vw] rounded-2xl bg-white p-8 shadow-2xl">
            <div className="flex flex-col items-center">
              <div className="relative">
                <div className="h-16 w-16 rounded-full border-4 border-slate-200"></div>
                <div className="absolute inset-0 h-16 w-16 animate-spin rounded-full border-4 border-transparent border-t-blue-600"></div>
              </div>

              <h3 className="mt-5 text-lg font-semibold text-slate-800">
                {overlayTitle}
              </h3>

              <p className="mt-2 text-center text-sm text-slate-500">
                {overlayMessage || overlayFallbackMessage}
              </p>

              <div className="mt-5 w-full">
                <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-600">
                  <span>Progress</span>
                  <span>{overlayProgress}%</span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all duration-300 ease-out"
                    style={{ width: `${overlayProgress}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {confirmState.open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${confirmState.action === 'clear' ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'}`}>
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M12 9v4" />
                  <path d="M12 17h.01" />
                  <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                </svg>
              </div>

              <div className="min-w-0 flex-1">
                <h3 className="text-base font-semibold text-slate-900">
                  {confirmState.action === 'clear' ? 'Clear Mapping' : 'Update Mapping'}
                </h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  {confirmState.action === 'clear'
                    ? 'This will remove the mapping for the selected stream. Do you want to continue?'
                    : 'This will save the current mapping configuration for the selected stream. Do you want to continue?'}
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmState({ open: false, action: null })}
                className="h-9 cursor-pointer rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = confirmState.action;
                  setConfirmState({ open: false, action: null });

                  if (action === 'clear') {
                    void runClear();
                    return;
                  }

                  void runSave();
                }}
                className={`h-9 cursor-pointer rounded-lg px-4 text-sm font-semibold text-white ${confirmState.action === 'clear' ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`}
              >
                {confirmState.action === 'clear' ? 'Clear' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

    <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:items-end">
      {/* Left Section */}
      <div className="space-y-1">
        <div className="text-lg font-semibold text-gray-900">
          Time Slot Mapping
        </div>

        <div className="text-xs text-gray-700">
          Node:{' '}
          {isNodeLoading ? (
            <span className="text-gray-500">Loading...</span>
          ) : (
            <span className="font-medium">
              {nodeDetails?.name || nodeId || '-'}{' '}
              {nodeDetails?.ip_address
                ? `(${nodeDetails.ip_address})`
                : ''}
            </span>
          )}
        </div>
      </div>

  {/* Center Section */}
  <div className="flex justify-center">
    <div className="flex flex-col items-center gap-2">
      <label className="text-sm font-semibold text-slate-700">
        Select Stream
      </label>

      <select
        value={selectedStream}
        onChange={(e) => {
          setSelectedStream(e.target.value);
          setOperationError('');
        }}
        className="cursor-pointer h-10 min-w-[120px] text-center rounded-xl border border-blue-200 bg-teal-50 px-4 text-sm font-medium shadow-md transition-all duration-200 hover:border-teal-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-200"
      >
        <option value="">Select Stream</option>

        {STREAM_OPTIONS.map((option) => (
          <option
            key={option.value}
            value={option.value}
          >
            {option.label}
          </option>
        ))}
      </select>
    </div>
  </div>

  {/* Right Section (Empty for alignment) */}
  <div />
</div>

      {!!operationError && (
        <div className="mt-3 rounded border border-red-200 bg-red-50 p-2 text-xs text-red-700">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="font-semibold">Error</div>
              <p className="mt-1">{operationError}</p>
            </div>
            <button
              type="button"
              onClick={() => setOperationError('')}
              className="cursor-pointer font-medium text-red-700 hover:text-red-900"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {!selectedStream ? (
        <div className="mt-10 flex justify-center">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
            <div className="flex justify-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-50">
                <svg
                  className="h-8 w-8 text-blue-600"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  strokeWidth="2"
                >
                  <path d="M9 17v-6h13v6" />
                  <path d="M13 7V3" />
                  <path d="M13 3l-3 3" />
                  <path d="M13 3l3 3" />
                  <path d="M3 11h6v6H3z" />
                </svg>
              </div>
            </div>

            <h3 className="mt-5 text-center text-lg font-semibold text-slate-800">
              Select a Stream
            </h3>

            <p className="mt-2 text-center text-sm text-slate-500">
              Please select a Stream from the dropdown above to load the Time Slot Mapping.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-4 rounded-4xl border border-slate-200 bg-white p-5 shadow-md">
            
<div className="grid grid-cols-1 gap-4 border-b border-slate-200 pb-4 xl:grid-cols-[260px_1fr_1fr_1.5fr_1fr]">

  {/* Current Stream */}
  <div className="rounded-xl border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 px-4 py-3">
    <div className="mt-2 inline-flex rounded-full bg-blue-100 px-2 py-1 text-xs font-semibold text-blue-700">
      Active Stream
    </div>

    <div className="mt-1 text-lg font-bold text-blue-700">
      {STREAM_OPTIONS.find(
        (s) => s.value === selectedStream
      )?.label}
    </div>

    {/* <div className="mt-2 text-xs text-slate-500">
      Configure mapping for this stream
    </div> */}
  </div>

  {/* Start Timeslot */}
  <div>
    <label className="mb-1 block text-xs font-medium text-slate-700">
      Starting Timeslot
    </label>

    <input
      type="number"
      min="1"
      max="31"
      value={mappingConfig.startTimeslot}
      onChange={(e) =>
        handleConfigChange(
          'startTimeslot',
          e.target.value
        )
      }
      className={`h-10 w-full rounded-lg border px-3 text-sm shadow-sm focus:ring-2 ${
        touchedFields.startTimeslot &&
        validationErrors.startTimeslot
          ? 'border-red-400 bg-red-50 focus:border-red-400 focus:ring-red-100'
          : 'border-blue-100 bg-blue-50/40 focus:border-blue-500 focus:ring-blue-200'
      }`}
      placeholder=" Range 1 - 31"
    />

    <div className="mt-1 min-h-[16px] text-xs text-red-600">
      {touchedFields.startTimeslot
        ? validationErrors.startTimeslot || ''
        : ''}
    </div>
  </div>

  {/* End Timeslot */}
  <div>
    <label className="mb-1 block text-xs font-medium text-slate-700">
      End Timeslot
    </label>

    <input
      type="number"
      min="1"
      max="31"
      value={mappingConfig.endTimeslot}
      onChange={(e) =>
        handleConfigChange(
          'endTimeslot',
          e.target.value
        )
      }
      className={`h-10 w-full rounded-lg border px-3 text-sm shadow-sm focus:ring-2 ${
        touchedFields.endTimeslot &&
        validationErrors.endTimeslot
          ? 'border-red-400 bg-red-50 focus:border-red-400 focus:ring-red-100'
          : 'border-blue-100 bg-blue-50/40 focus:border-blue-500 focus:ring-blue-200'
      }`}
      placeholder=" Range 1 - 31"
    />

    <div className="mt-1 min-h-[16px] text-xs text-red-600">
      {touchedFields.endTimeslot
        ? validationErrors.endTimeslot || ''
        : ''}
    </div>
  </div>

  {/* Destination */}
  <div>
    <label className="mb-1 block text-xs font-medium text-slate-700">
      Destination Stream
    </label>

    <select
      value={mappingConfig.destination}
      onChange={(e) =>
        handleConfigChange(
          'destination',
          e.target.value
        )
      }
      className={`h-10 w-full cursor-pointer rounded-lg border px-3 text-sm shadow-sm focus:ring-2 ${
        touchedFields.destination &&
        validationErrors.destination
          ? 'border-red-400 bg-red-50 focus:border-red-400 focus:ring-red-100'
          : 'border-blue-100 bg-blue-50/40 focus:border-blue-500 focus:ring-blue-200'
      }`}
    >
      <option value="">Select Destination Stream</option>

      {destinationOptions.map((option) => (
        <option
          key={option.value}
          value={option.value}
        >
          {option.label}
        </option>
      ))}
    </select>

    <div className="mt-1 min-h-[16px] text-xs text-red-600">
      {touchedFields.destination
        ? validationErrors.destination || ''
        : ''}
    </div>
  </div>

  {/* Channel */}
  <div>
    <label className="mb-1 block text-xs font-medium text-slate-700">
      Channel
    </label>

    <input
      type="number"
      min="1"
      max={
        CHANNEL_COUNTS_BY_CARD[
          selectedDestinationOption?.cardKey
        ] || 31
      }
      value={mappingConfig.channel}
      onChange={(e) =>
        handleConfigChange(
          'channel',
          e.target.value
        )
      }
      className={`h-10 w-full rounded-lg border px-3 text-sm shadow-sm focus:ring-2 ${
        touchedFields.channel &&
        validationErrors.channel
          ? 'border-red-400 bg-red-50 focus:border-red-400 focus:ring-red-100'
          : 'border-blue-100 bg-blue-50/40 focus:border-blue-500 focus:ring-blue-200'
      }`}
      placeholder="Enter Channel"
    />

    <div className="mt-1 min-h-[16px] text-xs text-red-600">
      {touchedFields.channel
        ? validationErrors.channel || ''
        : ''}
    </div>
  </div>

</div>



            
                  <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-center">
        <button
          type="button"
                  onClick={handleClear}
                  disabled={!selectedStream || isClearing || isSaving || isMappingLoading}
          className="h-9 cursor-pointer rounded-lg border border-gray-300 bg-red-500 px-4 text-sm font-medium text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isClearing ? 'Clearing...' : 'Clear Mapping'}
        </button>
        <button
          type="button"
                  onClick={handleSave}
                  disabled={isUpdateDisabled}
          className="h-9 cursor-pointer rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving ? 'Updating...' : 'Update Mapping'}
        </button>
      </div>
          </div>

        <div className="mt-6 mb-4 flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-md  ">
          <h3 className="text-base font-semibold text-slate-700">
            Current Mapping Status
          </h3>

          {/* <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            {rows.filter(r => r.slot !== '-').length} Mapped
          </span> */}
        </div>

          <div className="mt-4 overflow-x-auto rounded-lg border border-gray-400">
            <table className="w-full border-collapse text-[11px]">
              <thead>
                <tr className="sticky top-0 z-10 bg-teal-800 text-white">
                  <th className="w-[60px] border px-1 py-2">TS</th>
                  <th className="w-[60px] border px-1 py-2">Slot</th>
                  <th className="w-[60px] border px-1 py-2">Card</th>
                  <th className="w-[60px] border px-1 py-2">Channel</th>
                  <th className="w-[60px] border px-1 py-2">TS</th>
                  <th className="w-[60px] border px-1 py-2">Slot</th>
                  <th className="w-[60px] border px-1 py-2">Card</th>
                  <th className="w-[60px] border px-1 py-2">Channel</th>
                  <th className="w-[60px] border px-1 py-2">TS</th>
                  <th className="w-[60px] border px-1 py-2">Slot</th>
                  <th className="w-[60px] border px-1 py-2">Card</th>
                  <th className="w-[60px] border px-1 py-2">Channel</th>
                  <th className="w-[60px] border px-1 py-2">TS</th>
                  <th className="w-[60px] border px-1 py-2">Slot</th>
                  <th className="w-[60px] border px-1 py-2">Card</th>
                  <th className="w-[60px] border px-1 py-2">Channel</th>
                </tr>
              </thead>

              <tbody>
                {Array.from({ length: 8 }, (_, rowIndex) => {
                  const indexes = [rowIndex, rowIndex + 8, rowIndex + 16, rowIndex + 24];

                  return (
                    <tr key={rowIndex} className={rowIndex % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                      {indexes.map((idx) => {
                        const row = rows[idx];

                        return (
                          <React.Fragment key={row.timeSlot}>
                            <td className="min-w-[60px] border bg-teal-700 px-1 py-1 text-center font-medium text-white">
                              {row.timeSlot}
                            </td>
                            <td className="min-w-[60px] border p-1">
                              <div className={`flex h-[28px] items-center justify-center rounded-md border text-[10px] font-semibold ${row.slot !== '-' ? 'border-blue-200 bg-blue-50 text-slate-800' : 'border-gray-200 bg-gray-50 text-gray-500'}`}>
                                {row.slot}
                              </div>
                            </td>
                            <td className="min-w-[80px] border p-1">
                              <div className={`flex h-[28px] items-center justify-center rounded-md border text-[10px] font-semibold ${row.card !== 'N/A' ? 'border-slate-200 bg-slate-100 text-slate-700' : 'border-gray-200 bg-gray-50 text-gray-500'}`}>
                                {row.card}
                              </div>
                            </td>
                            <td className="min-w-[60px] border p-1">
                              <div className={`flex h-[28px] items-center justify-center rounded-md border text-[10px] font-semibold ${row.channel !== '-' ? 'border-emerald-200 bg-emerald-50 text-slate-800' : 'border-gray-200 bg-gray-50 text-gray-500'}`}>
                                {row.channel}
                              </div>
                            </td>
                          </React.Fragment>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}


    </div>
  );
};

export default TimeSlotMapping;
