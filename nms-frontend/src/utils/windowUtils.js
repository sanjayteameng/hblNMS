export const openRstpConfig5022 = (nodeId) => {             
  const width = 1200;
  const height = 700;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  // Pass nodeId so the back panel knows which device to show
  const url = `/rstpconfig-5022?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `rstpconfig-5022_${nodeId}`, features);

  if (!newWindow) {
    toast.error("Popup blocked! Please allow popups for this site.");
  }

  return newWindow;
};

export const openRstpConfig5040 = (nodeId) => {            
  const width = 1200;
  const height = 700;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  // Pass nodeId so the back panel knows which device to show
  const url = `/rstpconfig-5040?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `rstpconfig-5040_${nodeId}`, features);

  if (!newWindow) {
    toast.error("Popup blocked! Please allow popups for this site.");
  }

  return newWindow;
};


export const openRstpConfig5080 = (nodeId) => {             
  const width = 1200;
  const height = 700;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  // Pass nodeId so the back panel knows which device to show
  const url = `/rstpconfig-5080?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `rstpconfig-5080_${nodeId}`, features);

  if (!newWindow) {
    toast.error("Popup blocked! Please allow popups for this site.");
  }

  return newWindow;
};

export const openPortMapping = (nodeId, extraParams) => {             
  const width = 1200;
  const height = 700;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  const portCount = extraParams.portCount ?? 4;

  // Pass nodeId so the back panel knows which device to show
  const url = `/port-mapping?node=${encodeURIComponent(nodeId)}`+
    `&portCount=${encodeURIComponent(portCount)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `port-mapping_${nodeId}`, features);

  if (!newWindow) {
    toast.error("Popup blocked! Please allow popups for this site.");
  }

  return newWindow;
};


export const openDatetimeConfig5022 = (nodeId) => {             
  const width = 1200;
  const height = 700;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  // Pass nodeId so the back panel knows which device to show
  const url = `/datetimeconfig-5022?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `datetimeconfig-5022_${nodeId}`, features);

  if (!newWindow) {
    toast.error("Popup blocked! Please allow popups for this site.");
  }

  return newWindow;
};

export const openDatetimeConfig5040 = (nodeId) => {            
  const width = 1200;
  const height = 700;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  // Pass nodeId so the back panel knows which device to show
  const url = `/datetimeconfig-5040?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `datetimeconfig-5040_${nodeId}`, features);

  if (!newWindow) {
    toast.error("Popup blocked! Please allow popups for this site.");
  }

  return newWindow;
};


export const openDatetimeConfig5080 = (nodeId) => {             
  const width = 1200;
  const height = 700;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  // Pass nodeId so the back panel knows which device to show
  const url = `/datetimeconfig-5080?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `datetimeconfig-5080_${nodeId}`, features);

  if (!newWindow) {
    toast.error("Popup blocked! Please allow popups for this site.");
  }

  return newWindow;
};


export const openEthernetStatus5022 = (nodeId) => {
            
  const width = 1200;
  const height = 700;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  // Pass nodeId so the back panel knows which device to show
  const url = `/ethernetstatus-5022?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `ethernetstatus_5022_${nodeId}`, features);

  if (!newWindow) {
    toast.error("Popup blocked! Please allow popups for this site.");
  }

  return newWindow;
};

export const openEthernetStatus5040 = (nodeId) => {
            
  const width = 1200;
  const height = 700;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  // Pass nodeId so the back panel knows which device to show
  const url = `/ethernetstatus-5040?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `ethernetstatus-5040_${nodeId}`, features);

  if (!newWindow) {
    toast.error("Popup blocked! Please allow popups for this site.");
  }

  return newWindow;
};


export const openEthernetStatus5080 = (nodeId) => {
             
  const width = 1200;
  const height = 700;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  // Pass nodeId so the back panel knows which device to show
  const url = `/ethernetstatus-5080?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `ethernetstatus-5080_${nodeId}`, features);

  if (!newWindow) {
    toast.error("Popup blocked! Please allow popups for this site.");
  }

  return newWindow;
};


export const openTansyLiteE1PortStatus = (nodeId) => {
  const width = 760;
  const height = 540;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  const url = `/tansy-lite/e1-port-status?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `tansyLiteE1PortStatus_${nodeId}`, features);

  if (!newWindow) {
    toast.error('Popup blocked! Please allow popups for this site.');
  }

  return newWindow;
};

const openTansyLitePopup = (nodeId, pathname, windowName, width = 900, height = 500) => {
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  const url = `${pathname}?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `${windowName}_${nodeId}`, features);
  if (!newWindow) {
    toast.error('Popup blocked! Please allow popups for this site.');
  }
  return newWindow;
};

// Tansy Lite - Configuration
// export const openTansyLiteSwitchPortConfiguration = (nodeId) =>
//   openTansyLitePopup(nodeId, '/tansy-lite/switch/port-configuration', 'tansyLiteSwitchPortConfiguration');
export const openTansyLiteSwitchPortConfiguration = (nodeId) => {
 //openTansyLitePopup(nodeId, '/tansy-lite/switch/port-configuration', 'tansyLiteSwitchPortConfiguration');

  const width = 680;
  const height = 460;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  const url = `/tansy-lite/switch/port-configuration?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `tansyLiteSwitchPortConfiguration_${nodeId}`, features);

  if (!newWindow) {
    toast.error('Popup blocked! Please allow popups for this site.');
  }

  return newWindow;
};


export const openTansyLiteSwitchRstpConfiguration = (nodeId) =>{
  const width = 620;
  const height = 420;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  const url = `/tansy-lite/switch/rstp-configuration?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `tansyLiteE1PortConfiguration_${nodeId}`, features);

  if (!newWindow) {
    toast.error('Popup blocked! Please allow popups for this site.');
  }

  return newWindow;

}
  //openTansyLitePopup(nodeId, '/tansy-lite/switch/rstp-configuration', 'tansyLiteSwitchRstpConfiguration');
export const openTansyLiteSwitchVlanConfiguration = (nodeId) =>
  {
  const width = 780;
  const height = 460;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  const url = `/tansy-lite/switch/vlan-configuration?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `tansyLiteSwitchVlanConfiguration_${nodeId}`, features);

  if (!newWindow) {
    toast.error('Popup blocked! Please allow popups for this site.');
  }

  return newWindow;
};
  //openTansyLitePopup(nodeId, '/tansy-lite/switch/vlan-configuration', 'tansyLiteSwitchVlanConfiguration');
export const openTansyLiteSwitchQosConfiguration = (nodeId) =>
  openTansyLitePopup(nodeId, '/tansy-lite/switch/qos-configuration', 'tansyLiteSwitchQosConfiguration');
export const openTansyLiteE1PortConfiguration = (nodeId) =>{

const width = 640;
  const height = 520;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  const url = `/tansy-lite/e1-port-configuration?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `tansyLiteE1PortConfiguration_${nodeId}`, features);

  if (!newWindow) {
    toast.error('Popup blocked! Please allow popups for this site.');
  }

  return newWindow;

}
  //openTansyLitePopup(nodeId, '/tansy-lite/e1-port-configuration', 'tansyLiteE1PortConfiguration');
export const openTansyLiteSlotConfiguration = (nodeId) =>
  openTansyLitePopup(nodeId, '/tansy-lite/slot-configuration', 'tansyLiteSlotConfiguration');
export const openTansyLiteOpticalInterfaceConfiguration = (nodeId) =>{

const width = 940;
  const height = 620;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  const url = `/tansy-lite/optical-interface-configuration?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `tansyLiteOpticalInterfaceConfiguration_${nodeId}`, features);

  if (!newWindow) {
    toast.error('Popup blocked! Please allow popups for this site.');
  }

  return newWindow;



}

  //openTansyLitePopup(nodeId, '/tansy-lite/optical-interface-configuration', 'tansyLiteOpticalInterfaceConfiguration');
export const openTansyLiteClockConfiguration = (nodeId) =>{
const width = 620;
  const height = 580;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  const url = `/tansy-lite/clock-configuration?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `tansyLiteClockConfiguration_${nodeId}`, features);

  if (!newWindow) {
    toast.error('Popup blocked! Please allow popups for this site.');
  }

  return newWindow;


}
 // openTansyLitePopup(nodeId, '/tansy-lite/clock-configuration', 'tansyLiteClockConfiguration');
export const openTansyLiteTimeSlotMapping = (nodeId) =>
  {

  const width = 1390;
  const height = 500;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  const url = `/tansy-lite/time-slot-mapping?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `tansyLiteTimeSlotMapping_${nodeId}`, features);

  if (!newWindow) {
    toast.error('Popup blocked! Please allow popups for this site.');
  }

  return newWindow;
}
//  openTansyLitePopup(nodeId, '/tansy-lite/time-slot-mapping', 'tansyLiteTimeSlotMapping');
export const openTansyLiteRtcConfiguration = (nodeId) =>
{

  const width = 480;
  const height = 440;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  const url = `/tansy-lite/rtc-configuration?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `tansyLiteRtcConfiguration_${nodeId}`, features);

  if (!newWindow) {
    toast.error('Popup blocked! Please allow popups for this site.');
  }

  return newWindow;
}
  //openTansyLitePopup(nodeId, '/tansy-lite/rtc-configuration', 'tansyLiteRtcConfiguration');

// Tansy Lite - Status
export const openTansyLiteRstpStatus = (nodeId) =>
  {
const width = 720;
  const height = 588;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  const url = `/tansy-lite/rstp-status?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `tansyLiteRstpStatus_${nodeId}`, features);

  if (!newWindow) {
    toast.error('Popup blocked! Please allow popups for this site.');
  }

  return newWindow;
}

//  openTansyLitePopup(nodeId, '/tansy-lite/rstp-status', 'tansyLiteRstpStatus');
export const openTansyLiteEthernetSwitchStatus = (nodeId) =>
{
const width = 640;
  const height = 540;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  const url = `/tansy-lite/ethernet-switch-status?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `tansyLiteEthernetSwitchStatus_${nodeId}`, features);

  if (!newWindow) {
    toast.error('Popup blocked! Please allow popups for this site.');
  }

  return newWindow;



}


//  openTansyLitePopup(nodeId, '/tansy-lite/ethernet-switch-status', 'tansyLiteEthernetSwitchStatus');
export const openTansyLiteEthernetCounters = (nodeId) =>
{
 const width = 920;
  const height = 512;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  const url = `/tansy-lite/ethernet-counters?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `tansyLiteEthernetCounters_${nodeId}`, features);

  if (!newWindow) {
    toast.error('Popup blocked! Please allow popups for this site.');
  }

  return newWindow;

}
  //openTansyLitePopup(nodeId, '/tansy-lite/ethernet-counters', 'tansyLiteEthernetCounters');
export const openTansyLiteArpTable = (nodeId) =>
  openTansyLitePopup(nodeId, '/tansy-lite/arp-table', 'tansyLiteArpTable');
export const openTansyLiteE1PortTimeSlotMapping = (nodeId) =>
 {

  const width = 1180;
  const height = 540;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  const url = `/tansy-lite/e1-port-time-slot-mapping?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `tansyLiteE1PortTimeSlotMapping_${nodeId}`, features);

  if (!newWindow) {
    toast.error('Popup blocked! Please allow popups for this site.');
  }

  return newWindow;
}

 // openTansyLitePopup(nodeId, '/tansy-lite/e1-port-time-slot-mapping', 'tansyLiteE1PortTimeSlotMapping');
export const openTansyLiteSlotStatus = (nodeId) =>
  {

  const width = 1020;
  const height = 720;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  const url = `/tansy-lite/slot-status?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `tansyLiteSlotStatus_${nodeId}`, features);

  if (!newWindow) {
    toast.error('Popup blocked! Please allow popups for this site.');
  }

  return newWindow;
}
  
  //openTansyLitePopup(nodeId, '/tansy-lite/slot-status', 'tansyLiteSlotStatus');
export const openTansyLiteOpticalLogicalEthPortStatus = (nodeId) =>
 {
  const width = 680;
  const height = 420;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  const url = `/tansy-lite/optical-logical-eth-port-status?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `tansyLiteOpticalLogicalEthPortStatus_${nodeId}`, features);

  if (!newWindow) {
    toast.error('Popup blocked! Please allow popups for this site.');
  }

  return newWindow;
}


  //openTansyLitePopup(nodeId, '/tansy-lite/optical-logical-eth-port-status', 'tansyLiteOpticalLogicalEthPortStatus');
export const openTansyLiteLog = (nodeId) =>
  openTansyLitePopup(nodeId, '/tansy-lite/log', 'tansyLiteLog');

export const openTansyFrontPanel = (nodeId) => {
  const width = 1100;
  const height = 600;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  const url = `/tansy-frontpanel?nodesnum=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `TansyFrontPanel_${nodeId}`, features);

  if (!newWindow) {
    toast.error('Failed to open popup. Check popup blocker settings.');
  }
  return newWindow;
};
export const openEthoptcounterStatus5022 = (nodeId) => {
             
  const width = 1500;
  const height = 470;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  // Pass nodeId so the back panel knows which device to show
  const url = `/ethoptcountertatus-5022?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `ethoptcounter_5022_${nodeId}`, features);

  if (!newWindow) {
    toast.error("Popup blocked! Please allow popups for this site.");
  }

  return newWindow;
};

export const openEthoptcounterStatus5040 = (nodeId) => {
             
  const width = 1200;
  const height = 700;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  // Pass nodeId so the back panel knows which device to show
  const url = `/ethoptcountertatus-5040?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `ethoptcountertatus-5040_${nodeId}`, features);

  if (!newWindow) {
    toast.error("Popup blocked! Please allow popups for this site.");
  }

  return newWindow;
};

export const openEthoptcounterStatus5080 = (nodeId) => {
             
  const width = 1200;
  const height = 700;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  // Pass nodeId so the back panel knows which device to show
  const url = `/ethoptcountertatus-5080?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `ethoptcountertatus-5080_${nodeId}`, features);

  if (!newWindow) {
    toast.error("Popup blocked! Please allow popups for this site.");
  }

  return newWindow;
};

export const openRstpStatus5022 = (nodeId) => {
             
  const width = 1200;
  const height = 800;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  // Pass nodeId so the back panel knows which device to show
  const url = `/rstpstatus-5022?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `rstpstatus_5022_${nodeId}`, features);

  if (!newWindow) {
    toast.error("Popup blocked! Please allow popups for this site.");
  }

  return newWindow;
};

export const openRstpStatus5040 = (nodeId) => {
             
  const width = 1200;
  const height = 700;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  // Pass nodeId so the back panel knows which device to show
  const url = `/rstpstatus-5040?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `rstpstatus-5040_${nodeId}`, features);

  if (!newWindow) {
    toast.error("Popup blocked! Please allow popups for this site.");
  }

  return newWindow;
};


export const openRstpStatus5080 = (nodeId) => {
             
  const width = 1200;
  const height = 700;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  // Pass nodeId so the back panel knows which device to show
  const url = `/rstpstatus-5080?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `rstpstatus-5080_${nodeId}`, features);

  if (!newWindow) {
    toast.error("Popup blocked! Please allow popups for this site.");
  }

  return newWindow;
};

export const openLedStatus5022 = (nodeId) => {
             
  const width = 1200;
  const height = 700;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  // Pass nodeId so the back panel knows which device to show
  const url = `/ledstatus-5022?node=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `/ledstatus-5022_${nodeId}`, features);

  if (!newWindow) {
    toast.error("Popup blocked! Please allow popups for this site.");
  }

  return newWindow;
};

  /**
   * Opens a client configuration popup window for the specified node
   */
  export const openClientConfigPopup = (nodeId) => {
    const width = 900;
    const height = 600;
    const left = window.screen.width / 2 - width / 2;
    const top = window.screen.height / 2 - height / 2;

  
    const url = `/client-config?nodesnum=${encodeURIComponent(nodeId)}`;
    const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;
    
    return window.open(url, `client_config_${nodeId}`, features);
  };

  export const openConfigMappingFU = (nodeId) => {
    const width = 1200;  
    const height = 600;
    const left = window.screen.width / 2 - width / 2;
    const top = window.screen.height / 2 - height / 2;

    const url = `/config-mappingFU?nodesnum=${encodeURIComponent(nodeId)}`;
    const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

    return window.open(url, `ConfigMappingFU${nodeId}`, features);
  };

  export const openConfigMappingCU = (nodeId) => {
    const width = 1200;  
    const height = 600;
    const left = window.screen.width / 2 - width / 2;
    const top = window.screen.height / 2 - height / 2;

    const url = `/config-mappingCU?nodesnum=${encodeURIComponent(nodeId)}`;
    const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

    return window.open(url, `ConfigMappingCU${nodeId}`, features);
  };

  export const openViewMappedConfigWindow = (nodeId) => {
    const width = 1200;  
    const height = 600;
    const left = window.screen.width / 2 - width / 2;
    const top = window.screen.height / 2 - height / 2;

    const url = `/view-mapped-config?nodesnum=${encodeURIComponent(nodeId)}`;
    const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

    return window.open(url, `viewMappedConfig${nodeId}`, features);
  };

  export const openViewMappedConfigWindowCU = (nodeId) => {
    const width = 1200;  
    const height = 600;
    const left = window.screen.width / 2 - width / 2;
    const top = window.screen.height / 2 - height / 2;

    const url = `/view-mapped-configCU?nodesnum=${encodeURIComponent(nodeId)}`;
    const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

    return window.open(url, `viewMappedConfigCU${nodeId}`, features);
  };

  //Opens a slot information popup window for the specified node

  export const openSlotInformationWindow = (nodeId) => {
  const width = 1400;
  const height = 720;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  const url = `/slot-info?nodesnum=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `slotInfo_${nodeId}`, features);

  if (!newWindow) {
    toast.error("Failed to open popup. Check popup blocker settings.");
  }

  return newWindow;
  };

  export const openIOMappingStatus = (nodeId) => {
    const width = 1000;  
    const height = 600;
    const left = window.screen.width / 2 - width / 2;
    const top = window.screen.height / 2 - height / 2;

    const url = `/io-mapping-status?nodesnum=${encodeURIComponent(nodeId)}`;
    const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

    return window.open(url, `IOMappingStatus${nodeId}`, features);
  };
    

  export const openIOMappingStatusCU = (nodeId) => {
    const width = 1000;  
    const height = 600;
    const left = window.screen.width / 2 - width / 2;
    const top = window.screen.height / 2 - height / 2;

    const url = `/io-mapping-statusCU?nodesnum=${encodeURIComponent(nodeId)}`;
    const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

    return window.open(url, `IOMappingStatusCU${nodeId}`, features);
  };


  export const openAspectStatusFU = (nodeId) => {
    const width = 1100;
    const height = 600;
    const left = window.screen.width / 2 - width / 2;
    const top = window.screen.height / 2 - height / 2;

    const url = `/aspect-status-fu?nodesnum=${encodeURIComponent(nodeId)}`;
    const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

    return window.open(url, `AspectStatusFU${nodeId}`, features);
  };


  export const openAspectStatusCU = (nodeId) => {
    const width = 1100;
    const height = 600;
    const left = window.screen.width / 2 - width / 2;
    const top = window.screen.height / 2 - height / 2;

    const url = `/aspect-status-cu?nodesnum=${encodeURIComponent(nodeId)}`;
    const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

    return window.open(url, `AspectStatusCU${nodeId}`, features);
  };

  
  // Opens a rasta status popup window for the specified node
    export const openRastaStatusWindow = (nodeId) => {
    const width = 1000;
    const height = 600;
    const left = window.screen.width / 2 - width / 2;
    const top = window.screen.height / 2 - height / 2;

    const url = `/rasta-status?nodesnum=${encodeURIComponent(nodeId)}`;
    const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

    return window.open(url, `rastaStatus_${nodeId}`, features);
  };

// Opens a Ethernet status popup window for the specified node

  export const openEthernetStatusPopup = (nodeId) => {
  const width = 800;
  const height = 400;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;


  const url = `/ethernet-status?nodesnum=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;
  
  return window.open(url, `ethernetstatus${nodeId}`, features);
  };


export const openSlotInfoCU = (nodeId) => {
  const width = 1400;
  const height = 720;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;

  const url = `/slot-info-cu?nodesnum=${encodeURIComponent(nodeId)}`;
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;

  const newWindow = window.open(url, `slotInfo_${nodeId}`, features);

  if (!newWindow) {
    toast.error('Failed to open popup. Check popup blocker settings.');
  }

  return newWindow;
};


  /**
   * Send data from main window to popup window
   */
  export const sendDataToPopup = (popupWindow, data, messageType = 'NODE_POPUP_DATA') => {
    if (!popupWindow || popupWindow.closed) return;
    
    popupWindow.postMessage({
      type: messageType,
      payload: data,
    }, window.location.origin);
  };
  
  /**
   * Listen for messages from popup/parent window
   */
  export const setupMessageListener = (callback) => {
    const handleMessage = (event) => {
      if (event.origin !== window.location.origin) return;
      callback(event.data);
    };
  
    window.addEventListener('message', handleMessage);
    
    return () => {
      window.removeEventListener('message', handleMessage);
    };
  };
