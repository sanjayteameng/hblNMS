import { useState } from 'react';
import Draggable from 'react-draggable';

function Rstpconfig_5040({ isOpen, onClose }) {
  const [config, setConfig] = useState({
    rstpState: 'enable',
    maxAge: '20',
    forwardDelay: '15',
    helloTime: '2',
    switchAgeTime: '300',
    bridgePriority: '32768',
    trapEnable: 'enable'
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setConfig(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = () => {
    console.log('RSTP Configuration saved:', config);
    alert('Configuration saved successfully!');
  };

  const handleReset = () => {
    setConfig({
      rstpState: 'enable',
      maxAge: '20',
      forwardDelay: '15',
      helloTime: '2',
      switchAgeTime: '300',
      bridgePriority: '32768',
      trapEnable: 'enable'
    });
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
      <Draggable
        handle=".title-bar"
        bounds="parent"
        defaultPosition={{ x: 0, y: 0 }}
      >
        <div style={{
          width: '520px',
          background: '#ffffff',
          borderRadius: '10px',
          boxShadow: '0 8px 25px rgba(0, 0, 0, 0.12)',
          overflow: 'hidden',
          pointerEvents: 'auto'
        }}>
          {/* Clean Professional Title Bar */}
          <div
            className="title-bar"
            style={{
              background: '#117F8D', // Modern blue
              color: 'white',
              padding: '10px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '14px',
              fontWeight: '600',
              cursor: 'move'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '16px' }}>⚙</span>
              <span>RSTP Configuration</span>
            </div>
            <button
              onClick={onClose}
              style={{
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
              }}
            >
              ×
            </button>
          </div>

          {/* Content */}
          <div style={{ padding: '20px' }}>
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
                          disabled={isDisabled}
                          style={{
                            width: '100px',
                            padding: '6px 10px',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            background: isDisabled ? '#f1f5f9' : 'white',
                            fontSize: '13px',
                            color: isDisabled ? '#94a3b8' : '#1e293b'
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
                        disabled={isDisabled}
                        style={{
                          width: '100px',
                          padding: '6px 10px',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          background: isDisabled ? '#f1f5f9' : 'white',
                          fontSize: '13px',
                          color: isDisabled ? '#94a3b8' : '#1e293b'
                        }}
                      />
                      <span style={{ marginLeft: '8px', fontSize: '13px', color: '#64748b' }}>(0-61440)</span>
                    </td>
                  </tr>

                  <tr>
                    <td style={{ padding: '4px 0', fontSize: '13px', color: '#374151' }}>
                      <label>Trap Enable:</label>
                    </td>
                    <td>
                      <select
                        name="trapEnable"
                        value={config.trapEnable}
                        onChange={handleChange}
                        disabled={isDisabled}
                        style={{
                          width: '140px',
                          padding: '6px 10px',
                          border: '1px solid #cbd5e1',
                          borderRadius: '6px',
                          background: isDisabled ? '#f1f5f9' : 'white',
                          fontSize: '13px',
                          color: isDisabled ? '#94a3b8' : '#1e293b'
                        }}
                      >
                        <option value="enable">Enable</option>
                        <option value="disable">Disable</option>
                      </select>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Compact Professional Buttons */}
            <div style={{
              display: 'flex',
              gap: '10px',
              justifyContent: 'center',
              marginTop: '20px'
            }}>
              <button
                onClick={handleSubmit}
                style={{
                  padding: '7px 18px',
                  background: '#2563eb',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '13px',
                  fontWeight: '500',
                  cursor: 'pointer'
                }}
                onMouseOver={(e) => e.currentTarget.style.background = '#1d4ed8'}
                onMouseOut={(e) => e.currentTarget.style.background = '#2563eb'}
              >
                OK
              </button>
              <button
                onClick={handleReset}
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
                onMouseOver={(e) => e.currentTarget.style.background = '#475569'}
                onMouseOut={(e) => e.currentTarget.style.background = '#64748b'}
              >
                Reset
              </button>
              <button
                onClick={handleCancel}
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
                onMouseOver={(e) => e.currentTarget.style.background = '#b91c1c'}
                onMouseOut={(e) => e.currentTarget.style.background = '#dc2626'}
              >
                Cancel
              </button>
            </div>

            {/* Clean Status Bar */}
            <div style={{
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
            </div>
          </div>
        </div>
      </Draggable>
    </div>
  );
}

export default Rstpconfig_5040;