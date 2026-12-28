import React from 'react';
import { useSearchParams } from 'react-router-dom';

const Rstpconfig_5080 = () => {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get('node');

  /* ==================== PORT STATUS ==================== */
  const [portStatus, setPortStatus] = React.useState({
    optical1: null,
    optical2: null,
    copper1: null,
    copper2: null,
  });

  /* ==================== PORT SPEEDS ==================== */
  const portSpeeds = {
    optical1: portStatus.optical1 === 'up' ? '1000 Mbps' : '—',
    optical2: portStatus.optical2 === 'up' ? '1000 Mbps' : '—',
    copper1: portStatus.copper1 === 'up' ? '100 Mbps' : '—',
    copper2: portStatus.copper2 === 'up' ? '100 Mbps' : '—',
  };

  /* ==================== SNMP POLLING ==================== */
  React.useEffect(() => {
    if (!nodeId) return;

    const fetchPortStatus = async () => {
      try {
        const response = await fetch(`/api/node/${nodeId}/ports`);
        const data = await response.json();

        setPortStatus({
          optical1: data.OPT1 === 1 || data.OPT1 === "1" ? 'up' : 'down',
          optical2: data.OPT2 === 1 || data.OPT2 === "1" ? 'up' : 'down',
          copper1:  data.COP1 === 1 || data.COP1 === "1" ? 'up' : 'down',
          copper2:  data.COP2 === 1 || data.COP2 === "1" ? 'up' : 'down',
        });
      } catch (err) {
        console.error("SNMP fetch failed", err);
        setPortStatus({
          optical1: null,
          optical2: null,
          copper1: null,
          copper2: null,
        });
      }
    };

    fetchPortStatus();
    const interval = setInterval(fetchPortStatus, 5000);
    return () => clearInterval(interval);
  }, [nodeId]);

  React.useEffect(() => {
    if (nodeId) document.title = `Back Panel - Node ${nodeId}`;
  }, [nodeId]);

  /* ==================== STATUS DISPLAY ==================== */
  const getStatusDisplay = (status) => {
    if (status === 'up') return { text: 'Up', color: 'text-green-600' };
    if (status === 'down') return { text: 'Down', color: 'text-red-600' };
    return { text: '—', color: 'text-gray-500' };
  };

  /* ==================== COUNTERS (STATIC FOR NOW) ==================== */
  const counters = [
    'In unicast',
    'In broadcast',
    'In multicast',
    'In pause',
    'In undersize',
    'In oversize',
    'In Rxerr',
    'In FCS err',
  ];

  /* ==================== ACTIONS ==================== */
  const handleRefresh = () => window.location.reload();
  const handleClose = () => window.history.back();

  return (
    <div className="min-h-screen text-gray-900 flex flex-col items-center">

      {/* ==================== PORT STATUS TABLE ==================== */}
      {/* <div className="w-full max-w-4xl mx-auto mt-10 px-4">
        <div className="bg-white rounded-xl shadow border border-gray-200">
          <div className="px-6 py-4 border-b">
            <h2 className="text-lg font-semibold">Port Status</h2>
          </div>

          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-6 py-3 text-left"> </th>
                <th className="px-6 py-3 text-center">Optical 1</th>
                <th className="px-6 py-3 text-center">Optical 2</th>
                <th className="px-6 py-3 text-center">Copper 1</th>
                <th className="px-6 py-3 text-center">Copper 2</th>
              </tr>
            </thead>

            <tbody>
              <tr className="border-b">
                <td className="px-6 py-3 font-medium">Link Status</td>
                {[portStatus.optical1, portStatus.optical2, portStatus.copper1, portStatus.copper2]
                  .map((s, i) => {
                    const d = getStatusDisplay(s);
                    return (
                      <td key={i} className={`px-6 py-3 text-center font-semibold ${d.color}`}>
                        {d.text}
                      </td>
                    );
                  })}
              </tr>

              <tr>
                <td className="px-6 py-3 font-medium">Speed</td>
                <td className="px-6 py-3 text-center">{portSpeeds.optical1}</td>
                <td className="px-6 py-3 text-center">{portSpeeds.optical2}</td>
                <td className="px-6 py-3 text-center">{portSpeeds.copper1}</td>
                <td className="px-6 py-3 text-center">{portSpeeds.copper2}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div> */}

      {/* ==================== COUNTERS STATUS ==================== */}
      <div className="w-full max-w-4xl mx-auto mt-10 px-4 mb-10">
        <div className="bg-white rounded-xl shadow border border-gray-200">
          <div className="px-6 py-4 border-b">
            <h2 className="text-lg font-semibold">
              Eth and Opt Ports Counters Status
            </h2>
          </div>

          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-6 py-3 text-left">Counter</th>
                <th className="px-6 py-3 text-center">Port 1</th>
                <th className="px-6 py-3 text-center">Port 2</th>
                <th className="px-6 py-3 text-center">Port 3</th>
                <th className="px-6 py-3 text-center">Port 4</th>
                 <th className="px-6 py-3 text-center">Port 5</th>
                <th className="px-6 py-3 text-center">Port 6</th>
                <th className="px-6 py-3 text-center">Port 7</th>
                <th className="px-6 py-3 text-center">Port 8</th>
              </tr>
            </thead>

            <tbody>
              {counters.map((label) => (
                <tr key={label} className="border-b hover:bg-gray-50">
                  <td className="px-6 py-3 font-medium">{label}</td>
                  <td className="px-6 py-3 text-center font-mono">0000</td>
                  <td className="px-6 py-3 text-center font-mono">0000</td>
                  <td className="px-6 py-3 text-center font-mono">0000</td>
                  <td className="px-6 py-3 text-center font-mono">0000</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ==================== ACTION BUTTONS ==================== */}
      <div className="w-full max-w-4xl mx-auto px-4 mb-10 flex justify-end gap-4">
        <button
          onClick={handleRefresh}
          className="px-6 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700"
        >
          Refresh
        </button>
        <button
          onClick={handleClose}
          className="px-6 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700"
        >
          Close
        </button>
      </div>

    </div>
  );
};

export default Rstpconfig_5080;
