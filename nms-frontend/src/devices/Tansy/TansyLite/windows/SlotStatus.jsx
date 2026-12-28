import React, { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { API_BASE_URL } from '../../../../config';
import { motion } from "framer-motion";
import { RefreshCw, ChevronDown, X } from "lucide-react";
import axios from "axios";
const e1slot_info = 0;
const time_solt_channel = 0;
// ==================== Card Type Mapping ====================
const CARD_TYPE_MAP = {
  1: "EM",           // E&M 4 Port
  2: "4FXO_4FXS",    // 4FXO / 4FXS
  3: "TEN_FXO",      // 10 FXO
  4: "TEN_FXS",      // 10 FXS
  5: "EM_8PORT",     // E&M 8 Port
  6: "EM_4PORT",     // E&M 4 Port
  7: "ETH",          // Ethernet
  8: "RS232",        // RS232
  9: "2E1",          // 2E1 Card
};

const getCardTypeFromCode = (code, slotNumber) => {
  if (!code || typeof code !== "string" || code.length < 9) return "UNKNOWN";
  const slotIndex = slotNumber - 1;
  const cardDigit = code[slotIndex];
  return CARD_TYPE_MAP[cardDigit] || "UNKNOWN";
};

const getCardDisplayName = (type) => {
  console.log("type",type);
  const names = {
    EM: "E&M Card",
    EM_4PORT: "E&M 4-Port Card",
    EM_8PORT: "E&M 8-Port Card",
    "4FXO_4FXS": "4FXO / 4FXS Card",
    TEN_FXO: "10-Port FXO Card",
    TEN_FXS: "10-Port FXS Card",
    ETH: "Ethernet Card",
    RS232: "RS-232 Card",
    "2E1": "2E1 Card",
  };
  return names[type] || type;
};

// ==================== Main Component ====================
const SlotStatus = () => {
  const [searchParams] = useSearchParams();
  const nodeId = searchParams.get("node");
  const [isAutoRefreshEnabled, setIsAutoRefreshEnabled] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [cardType, setCardType] = useState(null);
  const [slotData, setSlotData] = useState({});
  const [nodeData, setNodeData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const isFetching = useRef(false);

  // Fetch Node Details  
  const fetchNodeDetails = async (nodeId) => {    
      const res = await fetch(`${API_BASE_URL}/api/hierarchical-data/${nodeId}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch node details");     
      return res.json();
  };

  const setCurrentPort = async (ip, community, deviceType, portNumber) => {
    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ip,
          community,
          deviceType,
          category: "Slot_info",
          operations: [{ oidKey: "PortNo", value: portNumber, type: "integer" }],
        },
        { withCredentials: true }
      );

      if (response.data.status !== "Success") throw new Error(`Failed to set port ${portNumber}`);
      //  console.log("response.data...1",response.data);
      await new Promise((resolve) => setTimeout(resolve, 300));
    } catch (err) {
      console.error(`Failed to set port ${portNumber}:`, err);
      throw err;
    }
  };

  const setCurrentslot = async (ip, community, deviceType, portNumber) => {
    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/snmp/set`,
        {
          ip,
          community,
          deviceType,
          category: "Slot_info",
          operations: [{ oidKey: "Slot_no", value: portNumber, type: "integer" }],
        },
        { withCredentials: true }
      );

      if (response.data.status !== "Success") throw new Error(`Failed to set port ${portNumber}`);
    //  console.log("response.data...",response.data);
      await new Promise((resolve) => setTimeout(resolve, 300));
    } catch (err) {
      console.error(`Failed to set port ${portNumber}:`, err);
      throw err;
    }
  };

  const gainMap = {
    0: "-13dB", 1: "-12dB", 2: "-11dB", 3: "-10dB",
    4: "-9dB", 5: "-8dB", 6: "-7dB", 7: "-6dB",
    8: "-5dB", 9: "-4dB", 10: "-3dB", 11: "-2dB",
    12: "-1dB", 13: "0dB", 14: "1dB", 15: "2dB",
    16: "3dB",
  };

  const outputGainMap = {
    0: "-3dB", 1: "-2dB", 2: "-1dB", 3: "0dB",
    4: "1dB", 5: "2dB", 6: "3dB", 7: "4dB",
    8: "5dB", 9: "6dB", 10: "7dB", 11: "8dB",
    12: "9dB", 13: "10dB", 14: "11dB", 15: "12dB",
    16: "13dB",
  };

  const quadModeMap = {
    0: "Master",
    1: "Slave",
  };

  const quadStatusMap = {
    0: "UP",
    1: "DOWN",
  };
  const quadRunningMap = {
   
    0: "N/A",
    1: "QUAD",
    2: "E1_Media",
  };

  // ================= API HELPERS =================
  const checkResponse = async (res, context = "Request") => {
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`${context} failed: ${res.status} - ${text.slice(0, 200)}`);
    }
    return res.json();
  };
  // ==================== Polling Functions ====================
  const pollEMStatus = async (ip, community, deviceType) => {
   
    await setCurrentslot(ip, community, deviceType, selectedSlot);

    const updatedPorts = [];
    const portsGain = [];
    const portsStatus = [];
    const portData = [];

    for (let portNum = 1; portNum <= 8; portNum++) {
      try {
      await setCurrentPort(ip, community, deviceType, portNum);
        if (portNum <= 4) {
          const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
            method: "POST",
            credentials: "include",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              ip,
              community,
              deviceType,
              category: "Slot_info",
              oidKeys: [
                "EnMInputGain",
                "EnMOutputGain",          
              ],
            }),
          });

          const data = await checkResponse(res,`SNMP Port Config - Port ${portNum}`);
        //console.log("data........",data);
          portData.port = portNum;       
      
          portsGain.push({
            port: portNum,
            e1No: data.results.e1No ?? "--",
            timeslot: data.results.timeslot ?? "--",          
            inputGain: gainMap[data.results.EnMInputGain] ?? "Unknown",
            outputGain: outputGainMap[data.results.EnMOutputGain] ?? "Unknown",
        });
        }

        // Ports 5-8: Quad Mode/Status
        if (portNum >= 5) {

          const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
            method: "POST",
            credentials: "include",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              ip,
              community,
              deviceType,
              category: "Slot_info",
              oidKeys: [            
                "EnMQuadMode",
                "EnMQuadStatus",
                "EnMRunningMedia",
              ],
            }),
          });

          const data = await checkResponse(res,`SNMP Port Config - Port ${portNum}`);
          
        console.log("data1........",data);
        portData.port = portNum;

        portsStatus.push({
            port: portNum,
            runningMedia: quadRunningMap[data.results.EnMRunningMedia] ?? "----",
            quadStatus: quadStatusMap[data.results.EnMQuadStatus] ?? "Unknown",
            modemMode: quadModeMap[data.results.EnMQuadMode] ?? "Unknown",
          });
        }

        updatedPorts.push(portData);
      } catch (err) {
        console.error(`Failed to poll port ${portNum}:`, err);
        updatedPorts.push({
          port: portNum,
          inputGain: "----",
          outputGain: "----",
          EnMQuadMode: "----",
          EnMQuadStatus: "----",
        });
      }

    }
    return { portsGain, portsStatus };

  };

  const pollEM_8portStatus = async (ip, community, deviceType) => {
  
  await setCurrentslot(ip, community, deviceType, selectedSlot);
  const updatedPorts = [];
  const portsGain = [];
  const portsStatus = [];
  const portData = [];

  for (let portNum = 1; portNum <= 8; portNum++) {
    try {
    await setCurrentPort(ip, community, deviceType, portNum);
     // if (portNum <= 4) {
        const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ip,
            community,
            deviceType,
            category: "Slot_info",
            oidKeys: [
              "EnMInputGain",
              "EnMOutputGain",          
            ],
          }),
        });

        const data = await checkResponse( res,`SNMP Port Config - Port ${portNum}`);
       // console.log("data........",data);
        portData.port = portNum;       
    
         portsGain.push({
          port: portNum,
          e1No: data.results.e1No ?? "--",
          timeslot: data.results.timeslot ?? "--",
         
          inputGain: gainMap[data.results.EnMInputGain] ?? "Unknown",
          outputGain: outputGainMap[data.results.EnMOutputGain] ?? "Unknown",
      });      

      updatedPorts.push(portData);
    } catch (err) {
      console.error(`Failed to poll port ${portNum}:`, err);

      updatedPorts.push({
        port: portNum,
        inputGain: "----",
        outputGain: "----",
        EnMQuadMode: "----",
        EnMQuadStatus: "----",
      });
    }
  }
  return { portsGain, portsStatus };

  };

  const pollEM_4portStatus = async (ip, community, deviceType) => {
  
  await setCurrentslot(ip, community, deviceType, selectedSlot);
  const updatedPorts = [];
  const portsGain = [];
  const portsStatus = [];
  const portData = [];

  for (let portNum = 1; portNum <= 4; portNum++) {
    try {
    await setCurrentPort(ip, community, deviceType, portNum);
     // if (portNum <= 4) {
        const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ip,
            community,
            deviceType,
            category: "Slot_info",
            oidKeys: [
              "EnMInputGain",
              "EnMOutputGain",          
            ],
          }),
        });

        const data = await checkResponse( res,`SNMP Port Config - Port ${portNum}`);
       // console.log("data........",data);
        portData.port = portNum;       
    
         portsGain.push({
          port: portNum,
          e1No: data.results.e1No ?? "--",
          timeslot: data.results.timeslot ?? "--",
         
          inputGain: gainMap[data.results.EnMInputGain] ?? "Unknown",
          outputGain: outputGainMap[data.results.EnMOutputGain] ?? "Unknown",
      });      

      updatedPorts.push(portData);
    } catch (err) {
      console.error(`Failed to poll port ${portNum}:`, err);

      updatedPorts.push({
        port: portNum,
        inputGain: "----",
        outputGain: "----",
        EnMQuadMode: "----",
        EnMQuadStatus: "----",
      });
    }
  }
  return { portsGain, portsStatus };

  };

  const poll4FXS4FXOStatus = async (ip, community, deviceType) => {
    const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ip, community, deviceType,
        category: "fxo_status",
        oidKeys: Array.from({ length: 8 }, (_, i) => i + 1).flatMap(p => [
          `FXS_Port${p}_E1`, `FXS_Port${p}_Timeslot`
        ]),
      }),
    });

    const data = await res.json();
    const r = data.results || {};
 console.log("data.results",data.results);
    return {
      ports: Array.from({ length: 8 }, (_, i) => i + 1).map(p => ({
        port: p.toString(),
        e1No: r[`FXS_Port${p}_E1`] ?? p.toString() , //"0",
        timeslot: r[`FXS_Port${p}_Timeslot`] ??  p.toString() , // "0",
      })),
    };
  };

  const pollTENFXOStatus = async (ip, community, deviceType) => {
    const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ip, community, deviceType,
        category: "fxo_status",
        oidKeys: Array.from({ length: 10 }, (_, i) => i + 1).flatMap(p => [
          `FXO_Port${p}_E1`, `FXO_Port${p}_Timeslot`
        ]),
      }),
    });

    const data = await res.json();
    const r = data.results || {};

    return {
      ports: Array.from({ length: 10 }, (_, i) => i + 1).map(p => ({
        port: p.toString(),
        e1No: r[`FXO_Port${p}_E1`] ?? p.toString() , //"0",
        timeslot: r[`FXO_Port${p}_Timeslot`] ??  p.toString(), //"0",
      })),
    };
  };

  const pollTENFXSStatus = async (ip, community, deviceType) => {
    // const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
    //   method: "POST",
    //   credentials: "include",
    //   headers: { "Content-Type": "application/json" },
    //   body: JSON.stringify({
    //     ip, community, deviceType,
    //     category: "fxs_status",
    //     oidKeys: Array.from({ length: 10 }, (_, i) => i + 1).flatMap(p => [
    //       `FXS_Port${p}_E1`, `FXS_Port${p}_Timeslot`
    //     ]),
    //   }),
    // });

    // const data = await res.json();
    // const r = data.results || {};

    // return {
    //   ports: Array.from({ length: 10 }, (_, i) => i + 1).map(p => ({
    //     port: p.toString(),
    //     e1No: r[`FXS_Port${p}_E1`] ?? "0",
    //     timeslot: r[`FXS_Port${p}_Timeslot`] ?? "0",
    //   })),
    // };

 return {
      ports: Array.from({ length: 10 }, (_, i) => i + 1).map(p => ({
        port: p.toString(),
        e1No:  p.toString() , //"0",
        timeslot:  p.toString() , //"0",
      })),
    };


  };

  const framingMap = {
  1: "Unframe",
  2: "PCM31",
  3: "PCM30",
  };

  const crcMap = {
    0: "Disabled",
    1: "Enabled",
  };

  const clockMap = {
    1: "Int Clk",
    2: "Rec from E1",
  };

  const speedValue = (value) => {
    const num = Number(value);
    return isNaN(num) ? "---" : num * 64;
  };

  const poll2E1Status = async (ip, community, deviceType) => {
  if (!ip || !community) return null;
  console.log("poll2E1Status..");
  const oidKeys = [
    "TWO_E1RstpState",
    "TWO_E1RstpTopChngCnt",
    "TWO_E1RstpBridgeId",
    "TWO_E1RstpRootBridgeId",
    "TWO_E1RstpBridgePriorty",

    ...Array.from({ length: 2 }, (_, i) => i + 1).flatMap((p) => [
      `TWO_E1RstpP${p}Link`,
      `TWO_E1RstpP${p}Ais`,
      `TWO_E1RstpP${p}Ral`,
      `TWO_E1RstpP${p}Flos`,
      `TWO_E1RstpP${p}Status`,
      `TWO_E1RstpP${p}Role`,
      `TWO_E1RstpP${p}IngCost`,
      `TWO_E1RstpP${p}EgCost`,
    ]),
  ];

  const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ip,
      community,
      deviceType,
      category: "Slot_info",
      oidKeys,
    }),
  });

  const data = await checkResponse(res, "2E1 RSTP Status");
  const r = data.results || {};
 console.log("r..",r);
  return {
    rstpState: Number(r.TWO_E1RstpState) === 1 ? "UP" : "DOWN",
    topologyChangeCount: Number(r.TWO_E1RstpTopChngCnt || 0),
    bridgeId: r.TWO_E1RstpBridgeId || "-",
    rootBridgeId: r.TWO_E1RstpRootBridgeId || "-",
    rootPriority: Number(r.TWO_E1RstpBridgePriorty || 0),

    ports: Array.from({ length: 2 }, (_, i) => {
      const p = i + 1;

      return {
        port: p,

        // E1 Port Status Table
        link: Number(r[`TWO_E1RstpP${p}Link`]) === 1 ? "UP" : "DOWN",
        ais: Number(r[`TWO_E1RstpP${p}Ais`]) === 1 ? "ON" : "OFF",
        ral: Number(r[`TWO_E1RstpP${p}Ral`]) === 1 ? "YES" : "NO",
        flos: Number(r[`TWO_E1RstpP${p}Flos`]) === 1 ? "ON" : "OFF",

        // RSTP Table
        status: Number(r[`TWO_E1RstpP${p}Status`]) === 1 ? "ON" : "OFF",
        role: Number(r[`TWO_E1RstpP${p}Role`]) === 1 ? "ON" : "OFF",

        ingress: Number(r[`TWO_E1RstpP${p}IngCost`] || 0),
        egress: Number(r[`TWO_E1RstpP${p}EgCost`] || 0),
      };
    }),
  };
  };
  const pollRS232Status = async (ip, community, deviceType) => {
    
  const updatedPorts = [];
  const rsdata = [];
    try {
      await setCurrentslot(ip, community, deviceType, selectedSlot);
        const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ip,
            community,
            deviceType,
            category: "Slot_info",
            oidKeys: [
              "ETHSpeed",
              "ETHStartingTS",
              "ETHE1ChannelNo",               
            ],
          }),
        });

        const data = await checkResponse( res,`SNMP status `);
        console.log("data........",data);
    
         rsdata.push({
        //  port: portNum,
          speed: data.results.ETHSpeed ?? "--",
          sts: data.results.ETHStartingTS ?? "--",         
          e1ch: gainMap[data.results.ETHE1ChannelNo] ?? "Unknown",
         
      });      

     // updatedPorts.push(portData);
    } catch (err) {
      console.error(`Failed to poll port ${portNum}:`, err);

      rsdata.push({
       // port: portNum,
         speed:  "0",
         sts:  "0",
         e1ch: "0",
      });
    }
 // }
  return { rsdata };
  
  
  // console.log("poll RS232 portStatus..");
  //   //  return {
  //   //   portsGain: Array.from({ length: 1 }, (_, i) => i + 1).map(p => ({
  //   //     port: p.toString(),
  //   //     speed: "0000", //r[`EM_Port${p}_E1`] ?? "0",
  //   //     sts: "0000", // r[`EM_Port${p}_Timeslot`] ?? "0",
  //   //     e1ch: "0000", // r[`EM_Port${p}_InputGain`] ?? "-06 db",
  //   //    // outputGain:"0000", //  r[`EM_Port${p}_OutputGain`] ?? "00 db",
  //   //   })),
  //   // };
  //     return {
  //     ports: Array.from({ length: 1 }, (_, i) => i + 1).map(p => ({
  //       port: p.toString(),
  //       speed:  "0",
  //       sts:  "0",
  //       e1ch: "0",
  //     })),
  //   };
    
  };

  const pollEthernetStatus = async (ip, community, deviceType) => {
    if (!ip || !community) return null;

    const oidKeys = [
      "EthRstpState",
      "EthRstpTopChngCnt",
      "EthRstpBridgeId",
      "EthRstpRootBridgeId",
      "EthRstpBridgePriorty",

      "EthRstpP1Link",
      "EthRstpP1Status",
      "EthRstpP1Role",
      "EthRstpP1IngCost",
      "EthRstpP1EgCost",

      "EthRstpP2Link",
      "EthRstpP2Status",
      "EthRstpP2Role",
      "EthRstpP2IngCost",
      "EthRstpP2EgCost",

      "EthRstpP3Link",
      "EthRstpP3Status",
      "EthRstpP3Role",
      "EthRstpP3IngCost",
      "EthRstpP3EgCost",
    ];

    const res = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ip,
        community,
        deviceType,
        category: "Slot_info",
        oidKeys,
      }),
    });

    const data = await checkResponse(res, "Ethernet RSTP Status");

    const r = data.results || {};
    console.log("r...",r);
    return {
      rstpState: Number(r.EthRstpState) === 1,
      topologyChangeCount: Number(r.EthRstpTopChngCnt || 0),
      bridgeId: r.EthRstpBridgeId || "-",
      rootBridgeId: r.EthRstpRootBridgeId || "-",
      rootBridgePriority: Number(r.EthRstpBridgePriorty || 0),

      ports: Array.from({ length: 3 }, (_, i) => {
        const p = i + 1;

        return {
          port: p,

          // 1 = UP, 2 = DOWN
          link: Number(r[`EthRstpP${p}Link`]) === 1 ? "UP" : "DOWN",

          // Your UI shows Port State
          state: Number(r[`EthRstpP${p}Role`]) === 1 ? "ON" : "OFF", //EthRstpP1Role

          // Your UI shows Port Status
          status: Number(r[`EthRstpP${p}Status`]) === 1 ? "ON" : "OFF", //EthRstpP1Status

          // No Cost OID available
          //cost: "-",

          ingressCost: Number(r[`EthRstpP${p}IngCost`] || 0),
          egressCost: Number(r[`EthRstpP${p}EgCost`] || 0),
        };
      }),
    };
  };
 
  // ==================== Fetch Slot Data ====================
  // const fetchSlotData = async () => {
  const fetchSlotData = async (slotNumber) => {
    // fetchSlotData(selectedSlot);
    if (!selectedSlot){
      // console.log("selectedSlot...",selectedSlot);  
        setCardType("");
        setSlotData(null);     
       return;
    }

    if (!nodeId || isFetching.current) return;

    setLoading(true);
    isFetching.current = true;
    setError(null);

    try {
      const node = await fetchNodeDetails(nodeId);
      setNodeData(node);
      console.log("node...",node);
      const statusRes = await fetch(`${API_BASE_URL}/api/snmp/get-data`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ip: node.ip_address,
          community: node.community,
          deviceType: node.device_model,
          category: "Slot_status",
          oidKeys: [`Slot${slotNumber}_Info`],   // Optional: keep for readability // oidKeys: ["Slot1_Info"],
        }),
      });

    const statusInfo = await statusRes.json();
    console.log("statusInfo...",statusInfo);
    const statusString = statusInfo.results?.[`Slot${slotNumber}_Info`] || statusInfo.results?.slot_card_status || "";
 //   const detectedCardType = getCardTypeFromCode(statusString, slotNumber);
    console.log("statusString...",statusString);
    setCardType(statusString);

      let cardData = {};

      switch (statusString) {
         case "1":
          cardData = await poll2E1Status(node.ip_address, node.community, node.device_model);
          break;
        case "2":
          cardData = await poll4FXS4FXOStatus(node.ip_address, node.community, node.device_model);
          break;       
        case "3":
          cardData = await pollEM_4portStatus(node.ip_address, node.community, node.device_model);
          break;
        case "4":
          cardData = await pollEMStatus(node.ip_address, node.community, node.device_model);
          break;
        case "10":
          cardData = await pollEthernetStatus(node.ip_address, node.community, node.device_model);
          break;
        case "11":
          cardData = await pollTENFXOStatus(node.ip_address, node.community, node.device_model);
          break;
        case "12":
          cardData = await pollTENFXSStatus(node.ip_address, node.community, node.device_model);
          break; 
        case "13":
          cardData = await pollEM_8portStatus(node.ip_address, node.community, node.device_model);
          break;      
        case "14":
          cardData = await pollRS232Status(node.ip_address, node.community, node.device_model);
          break;
      
        default:
          cardData = { message: "Card type not supported yet" };
      }

      setSlotData(cardData);
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoading(false);
      isFetching.current = false;
    }
  };

  useEffect(() => {
    fetchSlotData(selectedSlot); //fetchSlotData();
  }, [selectedSlot, nodeId]);

  useEffect(() => {
    if (!isAutoRefreshEnabled) return;
    const interval = setInterval(fetchSlotData(selectedSlot), 5000);
    return () => clearInterval(interval);
  }, [isAutoRefreshEnabled, selectedSlot]);

  const handleRefresh = () => fetchSlotData(selectedSlot); //fetchSlotData();

  // ==================== Render Card Content ====================
  const renderCardContent = () => {
    if (loading) return <div className="p-12 text-center text-gray-500">Loading slot data...</div>;
    if (error) return <div className="p-12 text-center text-red-600">Error: {error}</div>;
    if (!cardType || cardType === "UNKNOWN") {
      return <div className="p-12 text-center text-gray-500">No card detected in Slot {selectedSlot}</div>;
    }

    console.log("cardType......",cardType);
    switch (cardType) {
      case "1":
        return <E1Card_UI data={slotData} />;
      case "2":
        return <FXSFXOCardUI data={slotData} />;
      case "3":
        return <EMCard_4portUI data={slotData} />;
      case "4":
        return <EMCardUI data={slotData} />;
      case "10":
        return <ETHCard_UI data={slotData} />; 
      case "11":
        return <Ten_FXOCardUI data={slotData} />;
      case "12":
        return <Ten_FXSCardUI data={slotData} />;
      case "13":
        return <EMCard_8portUI data={slotData} />;      
      case "14":
        return <RS232Card_UI data={slotData} />;
        
      default:
        return (
              <div className="p-8 text-center text-gray-600">  Card is not present  </div>
          // <div className="p-8 text-center text-gray-600">Card type <strong>{cardType}</strong> UI is under development. </div>
        );
    }
  };

  return (
    <div className="w-full p-6 bg-gray-50 text-gray-800 shadow-md rounded-lg min-w-[1000px]">
      <style>{`
        ::-webkit-scrollbar { width: 10px; height: 8px; }
        ::-webkit-scrollbar-track { background: #edf2f7; border-radius: 4px; }
        ::-webkit-scrollbar-thumb { background: #cbd5e0; border-radius: 4px; }
      `}</style>

      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-semibold">Slot Status</h2>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium">Auto Refresh</label>
            <div
              style={{
                width: "60px",
                height: "30px",
                backgroundColor: isAutoRefreshEnabled ? "#22c55e" : "#d1d5db",
                borderRadius: "15px",
                position: "relative",
                cursor: "pointer",
                transition: "background-color 0.3s",
              }}
              onClick={() => setIsAutoRefreshEnabled(prev => !prev)}
            >
              <motion.div
                style={{
                  width: "26px",
                  height: "26px",
                  backgroundColor: "white",
                  borderRadius: "50%",
                  boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
                }}
                animate={{ x: isAutoRefreshEnabled ? 30 : 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
              />
            </div>
          </div>

          <button
            onClick={handleRefresh}
            disabled={loading}
            className="p-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
          >
            <RefreshCw size={20} className={loading ? "animate-spin" : ""} />
          </button>

          <button
            onClick={() => window.close()}
            className="p-2 bg-red-600 text-white rounded hover:bg-red-700"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* Info Bar */}
      <div className="flex justify-between text-sm mb-4 text-gray-600 bg-white p-3 rounded-lg shadow-sm">
        <p><span className="font-medium">Source Station:</span> {nodeData?.name || `Node ${nodeId}`}</p>
        <p><span className="font-medium">IP:</span> {nodeData?.ip_address || "N/A"}</p>
        <p><span className="font-medium">Last Updated:</span> {new Date().toLocaleString()}</p>
      </div>

      {/* Slot Selector */}
      <div className="mb-6 flex items-center gap-4">
        <div className="font-medium">Select Slot:</div>
        <div className="relative w-52">
          <select
            value={selectedSlot}
             disabled={loading}
           // onChange={(e) => setSelectedSlot(Number(e.target.value))}
            onChange={(e) => setSelectedSlot(e.target.value)}
            className="w-full appearance-none bg-white border border-gray-300 rounded-lg px-4 py-3 pr-10 focus:outline-none focus:border-blue-500 cursor-pointer"
          >
              <option value="">-- Select --</option>
            {Array.from({ length: 8 }, (_, i) => i + 1).map(slot => (
              <option key={slot} value={slot}>Slot {slot}</option>
            ))}
          </select>
          <ChevronDown className="absolute right-3 top-3.5 text-gray-500 pointer-events-none" size={20} />
        </div>

        <button
          onClick={handleRefresh}
          disabled={loading}
          className="inline-flex items-center px-6 py-3 rounded-lg bg-green-600 hover:bg-green-700 text-white disabled:bg-green-400 transition"
        >
          <RefreshCw size={18} className={`mr-2 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Card Header */}
      <div className="bg-teal-800 text-white px-6 py-4 flex items-center justify-between rounded-t-lg text-sm font-bold uppercase tracking-wider">
        {/* <div>SLOT {selectedSlot} — {cardType ? getCardDisplayName(cardType) : "Detecting..."}</div> */}
         <div>SLOT {selectedSlot}</div>
        <div className="text-xs opacity-75">TANSY-LITE MULTIPLEXER</div>
      </div>

      {/* Card Content */}
      <div className="bg-white border border-gray-200 rounded-b-lg overflow-hidden">
        {renderCardContent()}
      </div>
    </div>
  );
};

// ==================== UI Components ====================
const EMCardUI = ({ data }) => {
 // const { portsGain = [], portsStatus = [] } = data;
 console.log("data....",data);
 const { portsGain = [], portsStatus = [] } = data;

  return (
    <>
      <div className="p-4 border-b border-gray-200">
        <h3 className="text-xl font-semibold mb-3 text-gray-900">E&M Interface Card</h3>
        <div className="bg-white rounded-lg shadow-sm border border-gray-400 overflow-hidden">
        <table className="w-full text-sm rounded-lg shadow-sm border border-gray-400 overflow-hidden">
          <thead className="bg-teal-700 text-white">
            <tr>
              <th className="px-4 py-1.5 text-left border">Port</th>
             
                {time_solt_channel === 1 ? (
                  <>
                    <th className="px-4 py-1.5 text-center border">E1 NO</th>
                    <th className="px-4 py-1.5 text-center border">Timeslot</th>
                  </>
                ) : null}

              <th className="px-4 py-1.5 text-center border">Input-Gain</th>
              <th className="px-4 py-1.5 text-center border">Output-Gain</th>

               <th className="px-4 py-1.5 text-center border">Running-Media</th>
              <th className="px-4 py-1.5 text-center border">Quad Status</th>
              <th className="px-4 py-1.5 text-center border">Modem Mode</th>
            </tr>
          </thead>
          {/* <tbody>
            {portsGain.map((p, i) => (
              <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                <td className="px-4 py-1 font-medium border border-gray-400 overflow-hidden">Port {p.port}</td>
                {time_solt_channel === 1 ? (
                  <>
                  <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden">{p.e1No}</td>
                  <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden">{p.timeslot}</td>
                 </>
                ) : null}

                <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden font-mono">{p.inputGain}</td>
                <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden font-mono">{p.outputGain}</td>
              </tr>
            ))}
          </tbody> */}

          <tbody>
              {portsGain.map((p, i) => {
                const status = portsStatus[i];

                return (
                  <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                    <td className="px-4 py-1 font-medium border border-gray-400 overflow-hidden">
                      Port {p.port}
                    </td>

                    {time_solt_channel === 1 && (
                      <>
                        <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden">
                          {p.e1No}
                        </td>
                        <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden">
                          {p.timeslot}
                        </td>
                      </>
                    )}

                    <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden font-mono">
                      {p.inputGain}
                    </td>

                    <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden font-mono">
                      {p.outputGain}
                    </td>

                    <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden">
                      {status?.runningMedia}
                    </td>

                    <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden">
                      <span
                        className={`font-medium ${
                          status?.quadStatus === "UP"
                            ? "text-green-600"
                            : "text-red-600"
                        }`}
                      >
                        {status?.quadStatus}
                      </span>
                    </td>

                    <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden">
                      {status?.modemMode}
                    </td>
                  </tr>
                );
              })}
            </tbody>
        </table>
        </div>
      </div>

      {/* <div className="p-4 border-b border-gray-200">
        <h3 className="font-semibold mb-3 text-gray-900">E&M : Running-Media : Quad Status : Modem Mode</h3>
          <div className="bg-white rounded-lg shadow-sm border border-gray-400 overflow-hidden">
        <table className="w-full text-sm rounded-lg shadow-sm border border-gray-400 overflow-hidden">
          <thead className="bg-teal-700 text-white">
            <tr>
              <th className="px-4 py-1.5 text-left border">Port</th>
              <th className="px-4 py-1.5 text-center border">Running-Media</th>
              <th className="px-4 py-1.5 text-center border">Quad Status</th>
              <th className="px-4 py-1.5 text-center border">Modem Mode</th>
            </tr>
          </thead>
          <tbody>
            {portsStatus.map((p, i) => (
              <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                <td className="px-4 py-1 font-medium border border-gray-400 overflow-hidden">Port {p.port}</td>
                <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden">{p.runningMedia}</td>
                <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden">
                  <span className={`font-medium ${p.quadStatus === "UP" ? "text-green-600" : "text-red-600"}`}>
                    {p.quadStatus}
                  </span>
                </td>
                <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden">{p.modemMode}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div> */}
    </>
  );
};

const FXSFXOCardUI = ({ data }) => (
  <div className="p-6">
    <h3 className="text-xl font-semibold mb-4 text-gray-700">4FXO / 4FXS Interface Card</h3>
    <div className="bg-white rounded-lg shadow-sm border border-gray-400 overflow-hidden">
     <table className="w-full text-sm border-collapse rounded-lg shadow-sm border border-gray-400 overflow-hidden">
      <thead className="bg-teal-700 text-white">
        <tr>
          <th className="px-6 py-2 text-left border">Port</th>
          <th className="px-6 py-2 text-center border">E1 NO</th>
          <th className="px-6 py-2 text-center border">Timeslot</th>
        </tr>
      </thead>
      <tbody>
        {data.ports?.map((p, i) => (
          <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
            <td className="px-6 py-1 font-medium border border-gray-400 overflow-hidden">Port {p.port}</td>
            <td className="px-6 py-1 text-center border border-gray-400 overflow-hidden">{p.e1No}</td>
            <td className="px-6 py-1 text-center border border-gray-400 overflow-hidden">{p.timeslot}</td>
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  </div>
);

const Ten_FXOCardUI = ({ data }) => (
  <div className="p-6 border-b border-gray-200">
    <h3 className="text-xl font-semibold mb-4 text-gray-900">10 FXO Interface Card</h3>
    <div className="bg-white rounded-lg shadow-sm border border-gray-400 overflow-hidden">
    <table className="w-full text-sm border-collapse rounded-lg shadow-sm border border-gray-400 overflow-hidden">
      <thead className="bg-teal-700 text-white">
        <tr>
          <th className="px-6 py-2 text-left border">Port</th>
          <th className="px-6 py-2 text-center border">E1 NO</th>
          <th className="px-6 py-2 text-center border">Timeslot</th>
        </tr>
      </thead>
      <tbody>
        {data.ports?.map((p, i) => (
          <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
            <td className="px-6 py-1 font-medium border border-gray-400 overflow-hidden">Port {p.port}</td>
            <td className="px-6 py-1 text-center border border-gray-400 overflow-hidden">{p.e1No}</td>
            <td className="px-6 py-1 text-center border border-gray-400 overflow-hidden">{p.timeslot}</td>
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  </div>
);

const Ten_FXSCardUI = ({ data }) => (
  <div className="p-6">
    <h3 className="text-xl font-semibold mb-4 text-gray-700">10-Port FXS Status</h3>
    <div className="bg-white rounded-lg shadow-sm border border-gray-400 overflow-hidden">
     <table className="w-full text-sm border-collapse rounded-lg shadow-sm border border-gray-400 overflow-hidden">
      <thead className="bg-teal-700 text-white">
        <tr>
          <th className="px-6 py-2 text-left border">Port</th>
          <th className="px-6 py-2 text-center border">E1 NO</th>
          <th className="px-6 py-2 text-center border">Timeslot</th>
        </tr>
      </thead>
      <tbody>
        {data.ports?.map((p, i) => (
          <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
            <td className="px-6 py-1 font-medium border border-gray-400 overflow-hidden">Port {p.port}</td>
            <td className="px-6 py-1 text-center border border-gray-400 overflow-hidden">{p.e1No}</td>
            <td className="px-6 py-1 text-center border border-gray-400 overflow-hidden">{p.timeslot}</td>
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  </div>
);

const EMCard_8portUI = ({ data }) => {

   const { portsGain = [], portsStatus = [] } = data;
  return (
    <>
      <div className="p-4 border-b border-gray-200">
        {/* : E1 NO : Timeslot : Input-Gain : Output-Gain */}
        <h3 className="text-xl font-semibold mb-3 text-gray-900">E&M Interface </h3>
        <div className="bg-white rounded-lg shadow-sm border border-gray-400 overflow-hidden">
        <table className=" w-full text-sm rounded-lg shadow-sm border border-gray-400 overflow-hidden">
          <thead className="bg-teal-700 text-white">
            <tr>
              <th className="px-4 py-1.5 text-left border">Port</th>
                {time_solt_channel === 1 ? (
                <>
                  <th className="px-4 py-1.5 text-center border">E1 NO</th>
                  <th className="px-4 py-1.5 text-center border">Timeslot</th>
                </>
                ) : null}
                <th className="px-4 py-1.5 text-center border">Input-Gain</th>
              <th className="px-4 py-1.5 text-center border">Output-Gain</th>
            </tr>
          </thead>
          <tbody>
            {portsGain.map((p, i) => (
              <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                <td className="px-4 py-1 font-medium border border-gray-400 overflow-hidden">Port {p.port}</td>
                 {time_solt_channel === 1 ? (
                <> 
                  <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden">{p.e1No}</td>
                  <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden">{p.timeslot}</td>
                 </>
                ) : null}
                <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden font-mono">{p.inputGain}</td>
                <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden font-mono">{p.outputGain}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>

    
    </>
  );
};

const EMCard_4portUI = ({ data }) => {

  const { portsGain = [], portsStatus = [] } = data;
  return (
    <>
      <div className="p-4 border-b border-gray-200">
        {/* : E1 NO : Timeslot : Input-Gain : Output-Gain */}
        <h3 className="text-xl font-semibold mb-3 text-gray-900">E&M Interface Card</h3>
        <div className="bg-white rounded-lg shadow-sm border border-gray-400 overflow-hidden">
        <table className=" w-full text-sm rounded-lg shadow-sm border border-gray-400 overflow-hidden">
          <thead className="bg-teal-700 text-white">
            <tr>
              <th className="px-4 py-1.5 text-left border">Port</th>
                {time_solt_channel === 1 ? (
                <>
                  <th className="px-4 py-1.5 text-center border">E1 NO</th>
                  <th className="px-4 py-1.5 text-center border">Timeslot</th>
                </>
                ) : null}
                <th className="px-4 py-1.5 text-center border">Input-Gain</th>
              <th className="px-4 py-1.5 text-center border">Output-Gain</th>
            </tr>
          </thead>
          <tbody>
            {portsGain.map((p, i) => (
              <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                <td className="px-4 py-1 font-medium border border-gray-400 overflow-hidden">Port {p.port}</td>
                 {time_solt_channel === 1 ? (
                <> 
                  <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden">{p.e1No}</td>
                  <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden">{p.timeslot}</td>
                 </>
                ) : null}
                <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden font-mono">{p.inputGain}</td>
                <td className="px-4 py-1 text-center border border-gray-400 overflow-hidden font-mono">{p.outputGain}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>
    </>
  );
};

const EMinterfaceCard_UI = ({ data }) => {
  const ports = data.ports || [];

  return (
    <div className="p-4">
      <h3 className="text-xl font-semibold mb-3 text-gray-700">
        E&M Interface Card
      </h3>
      <table className="w-full text-sm border-collapse">
        <thead className="bg-gray-100">
          <tr>
            <th className="px-4 py-3 text-left border">E&amp;M</th>
              {time_solt_channel === 1 ? (
                <> 
                <th className="px-4 py-3 text-center border">E1 NO</th>
                <th className="px-4 py-3 text-center border">Timeslot</th>
                </>
                ) : null}
                <th className="px-4 py-3 text-center border">Input-Gain</th>
            <th className="px-4 py-3 text-center border">Output-Gain</th>
          </tr>
        </thead>
        <tbody>
          {ports.map((p, i) => (
            <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
              <td className="px-4 py-3 font-medium border">Port{p.port}</td>
                {time_solt_channel === 1 ? (
                <> 
                <td className="px-4 py-3 text-center border">{p.e1No}</td>
                <td className="px-4 py-3 text-center border">{p.timeslot}</td>
                </>
                ) : null}
                <td className="px-4 py-3 text-center border font-mono">{p.inputGain}</td>
              <td className="px-4 py-3 text-center border font-mono">{p.outputGain}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const E1Card_UI = ({ data }) => {
  
  if(e1slot_info==1)
  {
    const e1Info = data?.e1data?.[0] || {};
    return (
        <div className="bg-white border border-gray-400 text-sm p-6">
          
          {/* RSTP Section */}
          <div className="mb-1">
            <h3 className="font-semibold text-gray-800 py-1.5">
            Scada Ethernet Status 
            </h3>
            
          </div>

          {/* E1 Ports Status Section */}
      
          {/* <div className="font-semibold mb-4 text-gray-800 pb-2" > */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-400 overflow-hidden">
              {/* <h3 className="font-semibold mb-4 text-gray-800 border-b pb-2">         
            </h3> */}
          <table className="w-full text-sm rounded-lg shadow-sm border border-gray-400 overflow-hidden">
              <thead className="bg-teal-700 text-white">
                <tr>
                  <th className="border border-gray-400 px-4 py-1.5 text-left overflow-hidden w-48">Parameters </th>

                  <th className="border border-gray-400 px-4 py-1.5 "></th>
                </tr>
              </thead>
              <tbody> 
                <tr>
                  <td className="border border-gray-400 px-4 py-1.5 font-medium">E1 Port1 Framing</td>
                  <td className="border border-gray-400 px-4 py-1.5 text-center font-semibold text-red-600"> {e1Info.e1poort1framing ?? "--"}</td>
                  </tr>
                <tr className="bg-gray-50">
                  <td className="border border-gray-400 px-4 py-1.5 font-medium">E1 Port1 Speed</td>
                  <td className="border border-gray-400 px-4 py-1.5 text-center"> {e1Info.e1poort1speed ?? "--"}</td>
                          </tr>
                <tr>
                  <td className="border border-gray-400 px-4 py-1.5 font-medium">E1 Port1 CRC</td>
                  <td className="border border-gray-400 px-4 py-1.5 text-center"> {e1Info.e1poort1crc ?? "--"}</td>
                      </tr>
                <tr className="bg-gray-50">
                  <td className="border border-gray-400 px-4 py-1.5 font-medium">E1 Port1 Clock</td>
                  <td className="border border-gray-400 px-4 py-1.5 text-center font-semibold text-green-600"> {e1Info.e1poort1clock ?? "--"}</td>
                </tr>
                <tr className="bg-gray-50">
                  <td className="border border-gray-400 px-4 py-1.5 font-medium">E1 Port2 Framing</td>
                  <td className="border border-gray-400 px-4 py-1.5 text-center font-semibold text-green-600"> {e1Info.e1poort2framing ?? "--"}</td>
                </tr>
                  <tr className="bg-gray-50">
                  <td className="border border-gray-400 px-4 py-1.5 font-medium">E1 Port2 Speed</td>
                  <td className="border border-gray-400 px-4 py-1.5 text-center"> {e1Info.e1poort2speed ?? "--"}</td>
                </tr>
                <tr>
                  <td className="border border-gray-400 px-4 py-1.5 font-medium">E1 Port2 CRC</td>
                  <td className="border border-gray-400 px-4 py-1.5 text-center"> {e1Info.e1poort2crc ?? "--"}</td>
                </tr>
                <tr className="bg-gray-50">
                  <td className="border border-gray-400 px-4 py-1.5 font-medium">E1 Port2 Clock</td>
                  <td className="border border-gray-400 px-4 py-1.5 text-center font-semibold text-green-600"> {e1Info.e1poort2clock ?? "--"}</td>
                </tr>
              <tr className="bg-gray-50">
                  <td className="border border-gray-400 px-4 py-1.5 font-medium">Device priority</td>
                  <td className="border border-gray-400 px-4 py-1.5 text-center font-semibold text-green-600"> {e1Info.devicepriority ?? "--"}</td>
                </tr>
              </tbody>
          </table>
          </div>
    
        </div>
      );
  }
  else
  {
    const {
    topologyChangeCount = 4,
    bridgeId = "4c:4d:f3:d0:00:00",
    rootBridgeId = "4c:4d:f3:d0:00:00",
    rootPriority = 32768,
    ports = [
      { link: "DOWN", ais: "OFF", ral: "NO", flos: "ON" },
      { link: "DOWN", ais: "OFF", ral: "NO", flos: "ON" },
    ]
  } = data || {};
  return (
    <div className="bg-white border border-gray-400 text-sm p-6">
      
      {/* RSTP Section */}
      <div className="mb-8">
        <h3 className="text-xl font-semibold mb-4 text-gray-800 border-b pb-2">
          Scada Ethernet Interface Card
        </h3>
        
        <div className="grid grid-cols-2 gap-y-2 text-sm">
          <div className="font-medium">Topology change count :</div>
          <div>{topologyChangeCount}</div>

          <div className="font-medium">Bridge ID :</div>
          <div>{bridgeId}</div>

          <div className="font-medium">Root Bridge ID :</div>
          <div>{rootBridgeId}</div>

          <div className="font-medium">Root Bridge Priority :</div>
          <div>{rootPriority}</div>
        </div>
      </div>

      {/* E1 Ports Status Section */}
   
      {/* <div className="font-semibold mb-4 text-gray-800 pb-2" > */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-400 overflow-hidden">
          {/* <h3 className="font-semibold mb-4 text-gray-800 border-b pb-2">         
        </h3> */}
       <table className="w-full text-sm rounded-lg shadow-sm border border-gray-400 overflow-hidden">
           <thead className="bg-teal-700 text-white">
             <tr>
               <th className="border border-gray-400 px-4 py-1.5 text-left overflow-hidden">Port</th>

            <th className="border border-gray-400 px-4 py-1.5">PORT 1</th>
              <th className="border border-gray-400 px-4 py-1.5">PORT 2</th>

               {/* <th className="border border-gray-400 px-4 py-1.5 overflow-hidden">Port Link</th>
               <th className="border border-gray-400 px-4 py-1.5 overflow-hidden">Port State</th>
               <th className="border border-gray-400 px-4 py-1.5 overflow-hidden">Port Status</th>
               <th className="border border-gray-400 px-4 py-1.5 overflow-hidden">Ingress Cost</th>
               <th className="border border-gray-400 px-4 py-1.5 overflow-hidden">Egress Cost</th> */}
             </tr>
           </thead>
           <tbody> 
            {/* <tr>
              <td className="border border-gray-400 px-4 py-1.5 font-medium">Port Link</td>
              <td className="border border-gray-400 px-4 py-1.5 text-center font-semibold text-red-600">{ports[0].link}
              </td>
              <td className="border border-gray-400 px-4 py-1.5 text-center font-semibold text-red-600">{ports[1].link}
              </td>
            </tr> */}
            <tr className="bg-gray-50">
              <td className="border border-gray-400 px-4 py-1.5 font-medium">Port Status</td>
              <td className="border border-gray-400 px-4 py-1.5 text-center">{ports[0].status}</td>
              <td className="border border-gray-400 px-4 py-1.5 text-center">{ports[1].status}</td>
            </tr>
            <tr>
              <td className="border border-gray-400 px-4 py-1.5 font-medium">Port State  (Role)</td>
              <td className="border border-gray-400 px-4 py-1.5 text-center">{ports[0].role}</td>
              <td className="border border-gray-400 px-4 py-1.5 text-center">{ports[1].role}</td>
            </tr>
            <tr className="bg-gray-50">
              <td className="border border-gray-400 px-4 py-1.5 font-medium">Ingress Cost</td>
              <td className="border border-gray-400 px-4 py-1.5 text-center font-semibold text-green-600">{ports[0].ingress}</td>
              <td className="border border-gray-400 px-4 py-1.5 text-center font-semibold text-green-600">{ports[1].ingress}</td>
            </tr>
            <tr className="bg-gray-50">
              <td className="border border-gray-400 px-4 py-1.5 font-medium">Egress Cost</td>
              <td className="border border-gray-400 px-4 py-1.5 text-center font-semibold text-green-600">{ports[0].egress}</td>
              <td className="border border-gray-400 px-4 py-1.5 text-center font-semibold text-green-600">{ports[1].egress}</td>
            </tr>

             {/* {ports.map((p, i) => (
              <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                <td className="border border-gray-400 px-4 py-1.5 font-medium overflow-hidden">Port {p.port}</td>
                <td className="border border-gray-400 px-4 py-1.5 text-center font-semibold text-red-600 overflow-hidden">
                  {p.link}
                </td>
                <td className="border border-gray-400 px-4 py-1.5 text-center overflow-hidden">{p.state}</td>
                <td className="border border-gray-400 px-4 py-1.5 text-center overflow-hidden">{p.role}</td>
                <td className="border border-gray-400 px-4 py-1.5 text-center overflow-hidden">{p.ingress}</td>
                <td className="border border-gray-400 px-4 py-1.5 text-center overflow-hidden">{p.egress}</td>
              </tr>
            ))} */}
          </tbody>
       </table>
      </div>
 
 
      <div>
        <h3 className="font-semibold mb-1 text-gray-800 py-2.5">
          E1-PORTS Status 
        </h3>
      <div className="bg-white rounded-lg shadow-sm border border-gray-400 overflow-hidden">
        <table className="w-full text-sm rounded-lg shadow-sm border border-gray-400 overflow-hidden">
          <thead className="bg-teal-700 text-white ">
            <tr> 
              <th className="border border-gray-400 px-4 py-1.5 text-left">Parameter</th>
              <th className="border border-gray-400 px-4 py-1.5">PORT 1</th>
              <th className="border border-gray-400 px-4 py-1.5">PORT 2</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-gray-400 px-4 py-1.5 font-medium">Link Status</td>
              <td className="border border-gray-400 px-4 py-1.5 text-center font-semibold text-red-600">
                {ports[0].link}
              </td>
              <td className="border border-gray-400 px-4 py-1.5 text-center font-semibold text-red-600">
                {ports[1].link}
              </td>
            </tr>
            <tr className="bg-gray-50">
              <td className="border border-gray-400 px-4 py-1.5 font-medium">AIS Status</td>
              <td className="border border-gray-400 px-4 py-1.5 text-center">{ports[0].ais}</td>
              <td className="border border-gray-400 px-4 py-1.5 text-center">{ports[1].ais}</td>
            </tr>
            <tr>
              <td className="border border-gray-400 px-4 py-1.5 font-medium">RAL Status</td>
              <td className="border border-gray-400 px-4 py-1.5 text-center">{ports[0].ral}</td>
              <td className="border border-gray-400 px-4 py-1.5 text-center">{ports[1].ral}</td>
            </tr>
            <tr className="bg-gray-50">
              <td className="border border-gray-400 px-4 py-1.5 font-medium">FLOS Status</td>
              <td className="border border-gray-400 px-4 py-1.5 text-center font-semibold text-green-600">
                {ports[0].flos}
              </td>
              <td className="border border-gray-400 px-4 py-1.5 text-center font-semibold text-green-600">
                {ports[1].flos}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      </div>

    </div>
  );
  }
};

const RS232Card_UI = ({ data }) => {
 const rsInfo = data?.rsdata?.[0] || {};

  return (

     <div className="space-y-6 p-4">

      {/* RSTP Information */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-400 overflow-hidden">
        <div className="text-xl bg-teal-700 text-white px-4 py-2 font-semibold">
          RS232 Interface Card
        </div>

        {/* <table className="w-full text-sm border-r border-b border-gray-400"> */}
         <table className="w-full text-sm border-collapse rounded-lg shadow-sm border border-gray-400 overflow-hidden">
          <tbody>
            <tr>
              <td className="border px-4 py-2 font-medium border-r border-b border-gray-400 w-46">Speed [kbps]</td>
              <td className="border px-4 py-2 font-medium border-r border-b border-gray-400">
                : {rsInfo.speed ?? "--"}
              </td>
              
            </tr>

            <tr>
              <td className="border px-4 py-2 font-medium border-r border-b border-gray-400">
                Starting Ts
              </td>
              <td className="border px-4 py-2 font-medium border-r border-b border-gray-400">
                : {rsInfo.sts ?? "--"}
              </td>
            </tr>

            <tr>
              <td className="border px-4 py-2 font-medium border-r border-b border-gray-400">
                E1 Channel
              </td>
              <td className="border px-4 py-2 font-medium border-r border-b border-gray-400">
                : {rsInfo.e1ch ?? "--"}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
 </div>
  );
};

const ETHCard_UI = ({ data }) => {
  const ports = data?.ports || [];

  return (
    <div className="space-y-6 p-4">

      {/* RSTP Information */}
      <div className="bg-white border border-gray-400 rounded-lg shadow border overflow-hidden">
        <div className=" text-xl bg-teal-700 text-white px-4 py-2 font-semibold">
          Ethernet Interface Card (RSTP)
        </div>

        {/* <table className="w-full text-sm"> */}
         <table className="w-full text-sm border-collapse rounded-lg shadow-sm border border-gray-400 overflow-hidden">
          <tbody>
            <tr>
              <td className="border border-gray-400 px-4 py-2 font-medium">RSTP State</td>
              <td className="border border-gray-400 px-4 py-2">
                {data?.rstpState ? "ENABLE" : "DISABLE"}
              </td>
            </tr>

            <tr>
              <td className="border border-gray-400 px-4 py-2 font-medium">
                Topology Change Count
              </td>
              <td className="border border-gray-400 px-4 py-2">
                {data?.topologyChangeCount}
              </td>
            </tr>

            <tr>
              <td className="border border-gray-400 px-4 py-2 font-medium">
                Bridge ID
              </td>
              <td className="border border-gray-400 px-4 py-2 font-mono">
                {data?.bridgeId}
              </td>
            </tr>

            <tr>
              <td className="border border-gray-400 px-4 py-2 font-medium">
                Root Bridge ID
              </td>
              <td className="border border-gray-400 px-4 py-2 font-mono">
                {data?.rootBridgeId}
              </td>
            </tr>

            <tr>
              <td className="border border-gray-400 px-4 py-2 font-medium">
                Root Bridge Priority
              </td>
              <td className="border border-gray-400 px-4 py-2">
                {data?.rootBridgePriority}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Port Status */}
      <div className="bg-white border border-gray-400 rounded-lg shadow border overflow-hidden">
        <div className="bg-teal-700 text-white px-4 py-2 font-semibold">
          Ethernet Port Status
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse rounded-lg shadow-sm border border-gray-400 overflow-hidden">
            <thead className="bg-gray-100">
              <tr>
                <th className="border border-gray-400 px-3 py-2 text-left">Parameter</th>
                <th className="border border-gray-400 px-3 py-2 text-center">PORT1</th>
                <th className="border border-gray-400 px-3 py-2 text-center">PORT2</th>
                <th className="border border-gray-400 px-3 py-2 text-center">PORT3</th>
              </tr>
            </thead>

            <tbody>
              <tr>
                <td className="border border-gray-400 px-3 py-2 font-medium">Port Link</td>
                {ports.map((p) => (
                  <td key={`link-${p.port}`} className="border border-gray-400 px-3 py-2 text-center">
                    {p.link}
                  </td>
                ))}
              </tr>

              <tr>
                <td className="border border-gray-400 px-3 py-2 font-medium">Port State (Role)</td>
                {ports.map((p) => (
                  <td key={`state-${p.port}`} className="border border-gray-400 px-3 py-2 text-center">
                    {p.state}
                  </td>
                ))}
              </tr>

              <tr>
                <td className="border border-gray-400 px-3 py-2 font-medium">Port Status</td>
                {ports.map((p) => (
                  <td key={`status-${p.port}`} className="border border-gray-400 px-3 py-2 text-center">
                    {p.status}
                  </td>
                ))}
              </tr>

              {/* <tr>
                <td className="border px-3 py-2 font-medium">Port Cost</td>
                {ports.map((p) => (
                  <td key={`cost-${p.port}`} className="border px-3 py-2 text-center">
                    {p.cost}
                  </td>
                ))}
              </tr> */}

              <tr>
                <td className="border border-gray-400 px-3 py-2 font-medium">Ingress Cost</td>
                {ports.map((p) => (
                  <td key={`ingress-${p.port}`} className="border border-gray-400 px-3 py-2 text-center">
                    {p.ingressCost}
                  </td>
                ))}
              </tr>

              <tr>
                <td className="border border-gray-400 px-3 py-2 font-medium">Egress Cost</td>
                {ports.map((p) => (
                  <td key={`egress-${p.port}`} className="border border-gray-400 px-3 py-2 text-center">
                    {p.egressCost}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};

export default SlotStatus;
