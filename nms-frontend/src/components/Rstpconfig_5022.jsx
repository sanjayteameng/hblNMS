import { useState, useEffect, useRef } from 'react';
import Draggable from 'react-draggable';
import { useSearchParams } from 'react-router-dom';
import { API_BASE_URL } from '../config'; // Adjust path if needed

function Rstpconfig_5022({ isOpen, onClose, nodeData,   }) {
  const [searchParams] = useSearchParams();
  const nodeId = nodeData.id ; //propNodeId || searchParams.get('node'); // Flexible: prop or URL
// console.log("shashi..............");
 //console.log(nodeId);
  const [config, setConfig] = useState({
    rstpState: '',
    maxAge: '',
    forwardDelay: '',
    helloTime: '',
    switchAgeTime: '',
    bridgePriority: ''
   // trapEnable: 'enable'
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const isFetching = useRef(false);

  // ================= SNMP HELPERS =================
  const fetchNodeDetails = async (nid) => {
    if (!nid) throw new Error('No node ID provided');
    const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nid}`, {
      credentials: 'include'
    });
    if (!res.ok) throw new Error('Failed to fetch node details');
    return res.json();
  };

  // const fetchRstpConfig = async (ip, community, deviceType) => {
  //   // console.log("fetchRstpConfig ..................");
  //   const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
  //     method: 'POST',
  //     credentials: 'include',
  //     headers: { 'Content-Type': 'application/json' },
  //     body: JSON.stringify({
  //       ip,
  //       community,
  //       deviceType,
  //       category: 'rstp_info',
  //       oidKeys: [
  //        // 'rstpState',
  //         'StpMaxAge',
  //         'StpForwardDelay',
  //         'StpHelloTime',
  //         'Rstp_Default_Age_Time',
  //         'StpPriority'
  //         //'trapEnable'
  //       ]
  //     })
  //   });

  //   if (!res.ok) throw new Error('SNMP GET failed');
  //   const data = await res.json();

  //   //     console.log("data123  ..................");
  //   // console.log(data);
  //   //     console.log("data...........");

  //   return {
  //     rstpState: data.results?.rstpState === '1' ? 'enable' : 'disable',
  //     maxAge: data.results?.StpMaxAge || 'NA',
  //     forwardDelay: data.results?.StpForwardDelay || 'NA',
  //     helloTime: data.results?.StpHelloTime || 'NA',
  //     switchAgeTime: data.results?.Rstp_Default_Age_Time || 'NA',
  //     bridgePriority: data.results?.StpPriority || 'NA',
  //    // trapEnable: data.results?.trapEnable === '1' ? 'enable' : 'disable'
  //   };
  // };


  // ================= SNMP HELPERS =================
  const fetchRstpConfig = async () => {
    if (!nodeData?.ip_address || !nodeData?.community || !nodeData?.model) {
      throw new Error('Missing node information');
    }

    const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ip: nodeData.ip_address,
        community: 'private', // nodeData.community,
        deviceType: nodeData.model,
        category: 'rstp_info',
        oidKeys: [
          'StpMaxAge',
          'StpForwardDelay',
          'StpHelloTime',
          'Rstp_Default_Age_Time',
          'StpPriority',
          // Add 'rstpEnable' or similar when available
        ],
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to fetch RSTP configuration');
    }

    const data = await res.json();

    return {
      rstpState: 'enable', // Temporary: assume enabled until you have proper OID
      // Later: rstpState: data.results?.rstpEnable === '1' ? 'enable' : 'disable',
      maxAge: data.results?.StpMaxAge ?? '20',
      forwardDelay: data.results?.StpForwardDelay ?? '15',
      helloTime: data.results?.StpHelloTime ?? '2',
      switchAgeTime: data.results?.Rstp_Default_Age_Time ?? '300',
      bridgePriority: data.results?.StpPriority ?? '32768',
    };
  };


  const setRstpConfig = async (ip, community, deviceType, newConfig) => {
    const payload = {
      ip,
      community,
      deviceType,
      category: 'rstp_config',
      values: {
        rstpState: newConfig.rstpState === 'enable' ? '1' : '2',
        maxAge: newConfig.maxAge,
        forwardDelay: newConfig.forwardDelay,
        helloTime: newConfig.helloTime,
        switchAgeTime: newConfig.switchAgeTime,
        bridgePriority: newConfig.bridgePriority,
      //  trapEnable: newConfig.trapEnable === 'enable' ? '1' : '2'
      }
    };

    const res = await fetch(`${API_BASE_URL}/api/snmp/set-data`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'SNMP SET failed');
    }
  };

  // ================= LOAD CONFIG ON OPEN =================
  useEffect(() => {
   // console.log("abcd .............");
   // console.log(nodeId);
    
    if (!isOpen || !nodeId || isFetching.current) return;
 //console.log("abcd .............xyz");
    const loadConfig = async () => {
      isFetching.current = true;
      setLoading(true);
      setError(null);

      try {
       // const node = await fetchNodeDetails(nodeId);
        // console.log(".abcd .............");
         console.log(nodeData);
        const currentConfig = await fetchRstpConfig(
          nodeData.ip_address,
          nodeData.community,
          nodeData.model
        );
        setConfig(currentConfig);
      } catch (err) {
        console.error('Failed to load RSTP config:', err);
        setError(err.message || 'Failed to load configuration');
      } finally {
        setLoading(false);
        isFetching.current = false;
      }
    };

    loadConfig();
  }, [isOpen, nodeId]);

  // ================= HANDLERS =================
  const handleChange = (e) => {
    const { name, value } = e.target;
    setConfig(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async () => {
    if (loading) return;

    setLoading(true);
    setError(null);

    try {
      const node = await fetchNodeDetails(nodeId);
      await setRstpConfig(node.ip_address, node.community, node.device_model, config);
      alert('Configuration saved successfully!');
      onClose();
    } catch (err) {
      console.error('Save failed:', err);
      setError(err.message || 'Failed to save configuration');
    } finally {
      setLoading(false);
    }
  };

  // const handleRefresh = async () => {
  //   const currentConfig =  await fetchRstpConfig(
  //         nodeData.ip_address,
  //         nodeData.community,
  //         nodeData.model
  //       );
  //       console.log("currentConfig" ,currentConfig);
  //        if (!currentConfig.ok) throw new Error('SNMP GET failed');
  //   const data = await currentConfig.json();
  //   setConfig({
  //     // rstpState: '',
  //     // maxAge: '',
  //     // forwardDelay: '',
  //     // helloTime: '',
  //     // switchAgeTime: '',
  //     // bridgePriority: ''

  //    rstpState: data.results?.rstpState === '1' ? 'enable' : 'disable',
  //     maxAge: data.results?.StpMaxAge || 'NA',
  //     forwardDelay: data.results?.StpForwardDelay || 'NA',
  //     helloTime: data.results?.StpHelloTime || 'NA',
  //     switchAgeTime: data.results?.Rstp_Default_Age_Time || 'NA',
  //     bridgePriority: data.results?.StpPriority || 'NA'
  //    // trapEnable: 'enable'
  //   });
  //   setError(null);
  // };

  const handleRefresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const currentConfig = await fetchRstpConfig();
      setConfig(currentConfig);
      //alert('Refresh successfull!');
      console.log("currentConfig", currentConfig);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    onClose();
  };

  const isDisabled = config.rstpState === 'disable';

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      width: '100%',
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
     
      zIndex: 1000,
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
      pointerEvents: 'none'
    }}>
      <Draggable handle=".title-bar" bounds="parent">
        <div style={{
          width: '520px',
          background: '#ffffff',
          borderRadius: '10px',
          boxShadow: '0 8px 25px rgba(0, 0, 0, 0.12)',
          overflow: 'hidden',
          pointerEvents: 'auto'
        }}>
          {/* Title Bar */}
          <div className="title-bar" style={{
            background: '#117F8D',
            color: 'white',
            padding: '10px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '14px',
            fontWeight: '600',
            cursor: 'move'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '16px' }}>⚙</span>
              <span>RSTP Configuration</span>
            </div>
            <button onClick={onClose} style={{
              background: 'transparent',
              border: 'none',
              color: 'white',
              fontSize: '18px',
              cursor: 'pointer',
              width: '24px',
              height: '24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>×</button>
          </div>

          {/* Content */}
          <div style={{ padding: '20px', position: 'relative' }}>
            {loading && (
              <div style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(255,255,255,0.7)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 10,
                borderRadius: '8px'
              }}>
                <span style={{ fontSize: '14px', color: '#475569' }}>Loading...</span>
              </div>
            )}

            {error && (
              <div style={{
                background: '#fee2e2',
                color: '#991b1b',
                padding: '10px',
                borderRadius: '6px',
                marginBottom: '16px',
                fontSize: '13px'
              }}>
                Error: {error}
              </div>
            )}

            <div style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              padding: '16px'
            }}>
              <h3 style={{
                margin: '0 0 14px 0',
                fontSize: '12px',
                fontWeight: '600',
                color: '#475569',
                textTransform: 'uppercase',
                letterSpacing: '0.8px'
              }}>
                RSTP Settings
              </h3>

              <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 8px' }}>
                <tbody>
                  <tr>
                    <td style={{ padding: '4px 0', fontSize: '13px', color: '#374151', width: '190px' }}>
                      <label>RSTP State:</label>
                    </td>
                    <td>
                      <select
                        name="rstpState"
                        value={config.rstpState}
                        onChange={handleChange}
                        disabled={loading}
                        style={{
                          width: '140px',
                          padding: '6px 10px',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          background: 'white',
                          fontSize: '13px',
                          color: '#1e293b'
                        }}
                      >
                        <option value="enable">Enable</option>
                        <option value="disable">Disable</option>
                      </select>
                    </td>
                  </tr>

                  {[
                    { key: 'maxAge', label: 'RSTP Bridge Max Age' },
                    { key: 'forwardDelay', label: 'Forward Delay' },
                    { key: 'helloTime', label: 'RSTP Bridge Hello Time' },
                    { key: 'switchAgeTime', label: 'RSTP Switch Age Time' }
                  ].map(({ key, label }) => (
                    <tr key={key}>
                      <td style={{ padding: '4px 0', fontSize: '13px', color: '#374151' }}>
                        <label>{label}:</label>
                      </td>
                      <td>
                        <input
                          type="number"
                          name={key}
                          value={config[key]}
                          onChange={handleChange}
                          disabled={isDisabled || loading}
                          style={{
                            width: '100px',
                            padding: '6px 10px',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            background: (isDisabled || loading) ? '#f1f5f9' : 'white',
                            fontSize: '13px',
                            color: (isDisabled || loading) ? '#94a3b8' : '#1e293b'
                          }}
                        />
                        <span style={{ marginLeft: '8px', fontSize: '13px', color: '#64748b' }}>seconds</span>
                      </td>
                    </tr>
                  ))}

                  <tr>
                    <td style={{ padding: '4px 0', fontSize: '13px', color: '#374151' }}>
                      <label>Bridge Priority:</label>
                    </td>
                    <td>
                      <input
                        type="number"
                        name="bridgePriority"
                        value={config.bridgePriority}
                        onChange={handleChange}
                        disabled={isDisabled || loading}
                        style={{
                          width: '100px',
                          padding: '6px 10px',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          background: (isDisabled || loading) ? '#f1f5f9' : 'white',
                          fontSize: '13px',
                          color: (isDisabled || loading) ? '#94a3b8' : '#1e293b'
                        }}
                      />
                      <span style={{ marginLeft: '8px', fontSize: '13px', color: '#64748b' }}>(0-61440)</span>
                    </td>
                  </tr>

                  {/* <tr>
                    <td style={{ padding: '4px 0', fontSize: '13px', color: '#374151' }}>
                      <label>Trap Enable:............</label>
                    </td>
                    <td>
                      <select
                        name="trapEnable"
                        value={config.trapEnable}
                        onChange={handleChange}
                        disabled={isDisabled || loading}
                        style={{
                          width: '140px',
                          padding: '6px 10px',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          background: (isDisabled || loading) ? '#f1f5f9' : 'white',
                          fontSize: '13px',
                          color: (isDisabled || loading) ? '#94a3b8' : '#1e293b'
                        }}
                      >
                        <option value="enable">Enable</option>
                        <option value="disable">Disable</option>
                      </select>
                    </td>
                  </tr> */}
                </tbody>
              </table>
            </div>

            <div style={{
              display: 'flex',
              gap: '10px',
              justifyContent: 'center',
              marginTop: '20px'
            }}>
              <button
                onClick={handleSubmit}
                disabled={loading}
                style={{
                  padding: '7px 18px',
                  background: loading ? '#93c5fd' : '#2563eb',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '13px',
                  fontWeight: '500',
                  cursor: loading ? 'not-allowed' : 'pointer'
                }}
              >
                {loading ? 'Saving...' : 'Save'}
              </button>
              <button
                onClick={handleRefresh}
                disabled={loading}
                style={{
                  padding: '7px 18px',
                  background: '#64748b',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '13px',
                  fontWeight: '500',
                  cursor: 'pointer'
                }}
              >
                Refresh
              </button>
              <button
                onClick={handleCancel}
                disabled={loading}
                style={{
                  padding: '7px 18px',
                  background: '#dc2626',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '13px',
                  fontWeight: '500',
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
            </div>

            {/* <div style={{
              marginTop: '16px',
              padding: '8px 12px',
              background: '#f1f5f9',
              borderRadius: '6px',
              fontSize: '12px',
              color: '#475569',
              textAlign: 'center',
              fontWeight: '500'
            }}>
              {config.rstpState === 'enable' ? 'RSTP Enabled' : 'RSTP Disabled'}
            </div> */}
          </div>
        </div>
      </Draggable>
    </div>
  );
}

export default Rstpconfig_5022;



