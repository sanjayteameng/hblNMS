module.exports = {

    Lan_5022: {
    station_info: {
      stationIP: "1.3.6.1.2.1.48.1.9.1.4.1.0",
      snmpCommunity: "1.3.6.1.2.1.48.1.9.1.5.2.0", // "1.3.6.1.2.1.48.1.1.1.16.1",
      Subnetmask: "1.3.6.1.2.1.48.1.9.1.4.2.0",
      Gateway : "1.3.6.1.2.1.48.1.9.1.4.3.0",
      Macaddress : "1.3.6.1.2.1.48.1.9.1.4.4.0",
      SaveConfig : "1.3.6.1.2.1.48.1.9.1.4.5.0", //  integer  read_write
      Datetime : "1.3.6.1.2.1.48.1.9.1.6.6.0",
    },

    rstp_info: {
      StpPriority: "1.3.6.1.2.1.17.2.2.0",
      StpMaxAge: "1.3.6.1.2.1.17.2.12.0",
      StpHelloTime: "1.3.6.1.2.1.17.2.13.0",
      StpForwardDelay : "1.3.6.1.2.1.17.2.14.0",
      Rstp_Default_Age_Time : "1.3.6.1.2.1.17.4.2.0",

      Contact : "1.3.6.1.2.1.48.1.9.1.5.3.0", //  string  read_write
      Location : "1.3.6.1.2.1.48.1.9.1.5.4.0", //  string  read_write
      System_Name : "1.3.6.1.2.1.48.1.9.1.5.5.0", //  string  read_write
      Manager_IP : "1.3.6.1.2.1.48.1.9.1.5.6.0", //  string  read_write

    },

    rstp_status: {
      rstpState: "1.3.6.1.2.1.17.2.2.0",
      topologyChangeCount: "1.3.6.1.2.1.17.2.12.0",
      bridgeId: "1.3.6.1.2.1.17.2.5.0", //"1.3.6.1.2.1.17.2.13.0",
      rootBridgeId: "1.3.6.1.2.1.17.2.5.0", // "1.3.6.1.2.1.17.2.13.0",
      rootBridgePriority : "1.3.6.1.2.1.17.2.14.0",
    },

     rstp_port_info: {
      state_port1: "1.3.6.1.2.1.17.2.15.1.3.1",
      state_port2: "1.3.6.1.2.1.17.2.15.1.3.2",
      state_port3: "1.3.6.1.2.1.17.2.15.1.3.3",
      state_port4: "1.3.6.1.2.1.17.2.15.1.3.4",
   
      status_port1: "1.3.6.1.2.1.48.1.9.1.2.1.0",
      status_port2: "1.3.6.1.2.1.48.1.9.1.2.2.0",
      status_port3: "1.3.6.1.2.1.48.1.9.1.2.3.0",
      status_port4: "1.3.6.1.2.1.48.1.9.1.2.4.0",
   
      ingress_cost_port1: "1.3.6.1.2.1.48.1.9.1.2.1.0",
      ingress_cost_port2: "1.3.6.1.2.1.48.1.9.1.2.2.0",
      ingress_cost_port3: "1.3.6.1.2.1.48.1.9.1.2.3.0",
      ingress_cost_port4: "1.3.6.1.2.1.48.1.9.1.2.4.0",
   
      egress_cost_port1: "1.3.6.1.2.1.48.1.9.1.2.1.0",
      egress_cost_port2: "1.3.6.1.2.1.48.1.9.1.2.2.0",
      egress_cost_port3: "1.3.6.1.2.1.48.1.9.1.2.3.0",
      egress_cost_port4: "1.3.6.1.2.1.48.1.9.1.2.4.0",

      topologyCount_port1: "1.3.6.1.2.1.17.2.12.0",
      topologyCount_port2: "1.3.6.1.2.1.17.2.12.0",
      topologyCount_port3: "1.3.6.1.2.1.17.2.12.0",
      topologyCount_port4: "1.3.6.1.2.1.17.2.12.0",

    },

    eth_port_counters: {

      Switch_Port_number: "1.3.6.1.2.1.48.1.9.1.7.1.0",


      Unicast_port1: "1.3.6.1.2.1.48.1.9.1.7.2.0",
      Unicast_port2: "1.3.6.1.2.1.48.1.9.1.7.2.0",
      Unicast_port3: "1.3.6.1.2.1.48.1.9.1.7.2.0",
      Unicast_port4: "1.3.6.1.2.1.48.1.9.1.7.2.0",
   
      Broadcast_port1: "1.3.6.1.2.1.48.1.9.1.7.3.0",
      Broadcast_port2: "1.3.6.1.2.1.48.1.9.1.7.3.0",
      Broadcast_port3: "1.3.6.1.2.1.48.1.9.1.7.3.0",
      Broadcast_port4: "1.3.6.1.2.1.48.1.9.1.7.3.0",
   
      Multicast_port1: "1.3.6.1.2.1.48.1.9.1.7.4.0",
      Multicast_port2: "1.3.6.1.2.1.48.1.9.1.7.4.0",
      Multicast_port3: "1.3.6.1.2.1.48.1.9.1.7.4.0",
      Multicast_port4: "1.3.6.1.2.1.48.1.9.1.7.4.0",
   
      Pause_port1: "1.3.6.1.2.1.48.1.9.1.7.5.0",
      Pause_port2: "1.3.6.1.2.1.48.1.9.1.7.5.0",
      Pause_port3: "1.3.6.1.2.1.48.1.9.1.7.5.0",
      Pause_port4: "1.3.6.1.2.1.48.1.9.1.7.5.0",


      Undersize_port1: "1.3.6.1.2.1.48.1.9.1.7.6.0",
      Undersize_port2: "1.3.6.1.2.1.48.1.9.1.7.6.1",
      Undersize_port3: "1.3.6.1.2.1.48.1.9.1.7.6.2",
      Undersize_port4: "1.3.6.1.2.1.48.1.9.1.7.6.3",
   
      Oversize_port1: "1.3.6.1.2.1.48.1.9.1.7.7.0",
      Oversize_port2: "1.3.6.1.2.1.48.1.9.1.7.7.0",
      Oversize_port3: "1.3.6.1.2.1.48.1.9.1.7.7.0",
      Oversize_port4: "1.3.6.1.2.1.48.1.9.1.7.7.0",
   
      RxErr_port1: "1.3.6.1.2.1.48.1.9.1.7.8.0",
      RxErr_port2: "1.3.6.1.2.1.48.1.9.1.7.8.0",
      RxErr_port3: "1.3.6.1.2.1.48.1.9.1.7.8.0",
      RxErr_port4: "1.3.6.1.2.1.48.1.9.1.7.8.0",
   
      FCSErr_port1: "1.3.6.1.2.1.48.1.9.1.7.9.0",
      FCSErr_port2: "1.3.6.1.2.1.48.1.9.1.7.9.0",
      FCSErr_port3: "1.3.6.1.2.1.48.1.9.1.7.9.0",
      FCSErr_port4: "1.3.6.1.2.1.48.1.9.1.7.9.0",
      

      // Unicast_port1: "1.3.6.1.2.1.48.1.9.1.7.2.0",
      // // Unicast_port2: "1.3.6.1.2.1.48.1.9.1.7.2.0",
      // // Unicast_port3: "1.3.6.1.2.1.48.1.9.1.7.2.0",
      // // Unicast_port4: "1.3.6.1.2.1.48.1.9.1.7.2.0",
   
      // Broadcast_port1: "1.3.6.1.2.1.48.1.9.1.7.3.0",
      // // Broadcast_port2: "1.3.6.1.2.1.48.1.9.1.7.3.0",
      // // Broadcast_port3: "1.3.6.1.2.1.48.1.9.1.7.3.0",
      // // Broadcast_port4: "1.3.6.1.2.1.48.1.9.1.7.3.0",
   
      // Multicast: "1.3.6.1.2.1.48.1.9.1.7.4.0",
      // // Multicast_port2: "1.3.6.1.2.1.48.1.9.1.7.4.0",
      // // Multicast_port3: "1.3.6.1.2.1.48.1.9.1.7.4.0",
      // // Multicast_port4: "1.3.6.1.2.1.48.1.9.1.7.4.0",
   
      // Pause: "1.3.6.1.2.1.48.1.9.1.7.5.0",
      // // Pause_port2: "1.3.6.1.2.1.48.1.9.1.7.5.0",
      // // Pause_port3: "1.3.6.1.2.1.48.1.9.1.7.5.0",
      // // Pause_port4: "1.3.6.1.2.1.48.1.9.1.7.5.0",


      // Undersize: "1.3.6.1.2.1.48.1.9.1.7.6.0",
      // // Undersize_port2: "1.3.6.1.2.1.48.1.9.1.7.6.1",
      // // Undersize_port3: "1.3.6.1.2.1.48.1.9.1.7.6.2",
      // // Undersize_port4: "1.3.6.1.2.1.48.1.9.1.7.6.3",
   
      // Oversize: "1.3.6.1.2.1.48.1.9.1.7.7.0",
      // // Oversize_port2: "1.3.6.1.2.1.48.1.9.1.7.7.0",
      // // Oversize_port3: "1.3.6.1.2.1.48.1.9.1.7.7.0",
      // // Oversize_port4: "1.3.6.1.2.1.48.1.9.1.7.7.0",
   
      // RxErr: "1.3.6.1.2.1.48.1.9.1.7.8.0",
      // // RxErr_port2: "1.3.6.1.2.1.48.1.9.1.7.8.0",
      // // RxErr_port3: "1.3.6.1.2.1.48.1.9.1.7.8.0",
      // // RxErr_port4: "1.3.6.1.2.1.48.1.9.1.7.8.0",
   
      // FCSErr: "1.3.6.1.2.1.48.1.9.1.7.9.0",
      // // FCSErr_port2: "1.3.6.1.2.1.48.1.9.1.7.9.0",
      // // FCSErr_port3: "1.3.6.1.2.1.48.1.9.1.7.9.0",
      // // FCSErr_port4: "1.3.6.1.2.1.48.1.9.1.7.9.0",

    },

    eth_port_counters1: {

      Switch_Port_number: "1.3.6.1.2.1.48.1.9.1.7.1.0",
      Unicast_port1: "1.3.6.1.2.1.48.1.9.1.7.2.0",
      Unicast_port2: "1.3.6.1.2.1.48.1.9.1.7.2.0",
      Unicast_port3: "1.3.6.1.2.1.48.1.9.1.7.2.0",
      Unicast_port4: "1.3.6.1.2.1.48.1.9.1.7.2.0",
   
      Broadcast_port1: "1.3.6.1.2.1.48.1.9.1.7.3.0",
      Broadcast_port2: "1.3.6.1.2.1.48.1.9.1.7.3.0",
      Broadcast_port3: "1.3.6.1.2.1.48.1.9.1.7.3.0",
      Broadcast_port4: "1.3.6.1.2.1.48.1.9.1.7.3.0",
   
      Multicast_port1: "1.3.6.1.2.1.48.1.9.1.7.4.0",
      Multicast_port2: "1.3.6.1.2.1.48.1.9.1.7.4.0",
      Multicast_port3: "1.3.6.1.2.1.48.1.9.1.7.4.0",
      Multicast_port4: "1.3.6.1.2.1.48.1.9.1.7.4.0",
   
      Pause_port1: "1.3.6.1.2.1.48.1.9.1.7.5.0",
      Pause_port2: "1.3.6.1.2.1.48.1.9.1.7.5.0",
      Pause_port3: "1.3.6.1.2.1.48.1.9.1.7.5.0",
      Pause_port4: "1.3.6.1.2.1.48.1.9.1.7.5.0",


      Undersize_port1: "1.3.6.1.2.1.48.1.9.1.7.6.0",
      Undersize_port2: "1.3.6.1.2.1.48.1.9.1.7.6.1",
      Undersize_port3: "1.3.6.1.2.1.48.1.9.1.7.6.2",
      Undersize_port4: "1.3.6.1.2.1.48.1.9.1.7.6.3",
   
      Oversize_port1: "1.3.6.1.2.1.48.1.9.1.7.7.0",
      Oversize_port2: "1.3.6.1.2.1.48.1.9.1.7.7.0",
      Oversize_port3: "1.3.6.1.2.1.48.1.9.1.7.7.0",
      Oversize_port4: "1.3.6.1.2.1.48.1.9.1.7.7.0",
   
      RxErr_port1: "1.3.6.1.2.1.48.1.9.1.7.8.0",
      RxErr_port2: "1.3.6.1.2.1.48.1.9.1.7.8.0",
      RxErr_port3: "1.3.6.1.2.1.48.1.9.1.7.8.0",
      RxErr_port4: "1.3.6.1.2.1.48.1.9.1.7.8.0",
   
      FCSErr_port1: "1.3.6.1.2.1.48.1.9.1.7.9.0",
      FCSErr_port2: "1.3.6.1.2.1.48.1.9.1.7.9.0",
      FCSErr_port3: "1.3.6.1.2.1.48.1.9.1.7.9.0",
      FCSErr_port4: "1.3.6.1.2.1.48.1.9.1.7.9.0",

    },

    eth_link: {
      eth_link1: "1.3.6.1.2.1.48.1.9.1.2.1.0",
      eth_link2: "1.3.6.1.2.1.48.1.9.1.2.2.0",
      eth_link3: "1.3.6.1.2.1.48.1.9.1.2.3.0",
      eth_link4: "1.3.6.1.2.1.48.1.9.1.2.4.0",
    },
    eth_speed:{
      eth_speed1: "1.3.6.1.2.1.48.1.9.1.3.1.0",
      eth_speed2: "1.3.6.1.2.1.48.1.9.1.3.2.0",
      eth_speed3: "1.3.6.1.2.1.48.1.9.1.3.3.0",
      eth_speed4: "1.3.6.1.2.1.48.1.9.1.3.4.0",
    },

    eth_operational: {
      eth_operational1: "1.3.6.1.2.1.48.1.9.1.6.1.0", //"1.3.6.1.2.1.48.1.9.1.2.1.0",
      eth_operational2: "1.3.6.1.2.1.48.1.9.1.6.2.0", //"1.3.6.1.2.1.48.1.9.1.2.2.0",
      eth_operational3: "1.3.6.1.2.1.48.1.9.1.6.3.0", //"1.3.6.1.2.1.48.1.9.1.2.3.0",
      eth_operational4: "1.3.6.1.2.1.48.1.9.1.6.4.0", //"1.3.6.1.2.1.48.1.9.1.2.4.0",
    },

    Ethernet_traps: {
      eth_trap1: "1.3.6.1.2.1.48.1.9.1.2.1.0",
      eth_trap2: "1.3.6.1.2.1.48.1.9.1.2.2.0",
      eth_trap3: "1.3.6.1.2.1.48.1.9.1.2.3.0",
      eth_trap4: "1.3.6.1.2.1.48.1.9.1.2.4.0",
    },

  },

Lan_5040: {
 station_info: {
      stationIP: "1.3.6.1.2.1.48.1.9.1.4.1.0",
      snmpCommunity: "1.3.6.1.2.1.48.1.1.1.16.1",
      Subnetmask: "1.3.6.1.2.1.48.1.9.1.4.2.0",
      Gateway : "1.3.6.1.2.1.48.1.9.1.4.3.0",
      Macaddress : "1.3.6.1.2.1.48.1.9.1.4.4.0",
    },

    eth_link: {
      eth_link1: "1.3.6.1.2.1.48.1.9.1.2.1.0",
      eth_link2: "1.3.6.1.2.1.48.1.9.1.2.2.0",
      eth_link3: "1.3.6.1.2.1.48.1.9.1.2.3.0",
      eth_link4: "1.3.6.1.2.1.48.1.9.1.2.4.0",
    },
    eth_speed:{
      eth_speed1: "1.3.6.1.2.1.48.1.9.1.3.1.0",
      eth_speed2: "1.3.6.1.2.1.48.1.9.1.3.2.0",
      eth_speed3: "1.3.6.1.2.1.48.1.9.1.3.3.0",
      eth_speed4: "1.3.6.1.2.1.48.1.9.1.3.4.0",
    }
  },

Lan_5080: {

  station_info: {
      stationIP: "1.3.6.1.2.1.48.1.1.1.5.1",
      snmpCommunity: "1.3.6.1.2.1.48.1.1.1.16.1",
    },
      eth_link: {
        eth_link1: "1.3.6.1.2.1.48.1.7.1.2.1.0",
        eth_link2: "1.3.6.1.2.1.48.1.7.1.2.2.0",
        eth_link3: "1.3.6.1.2.1.48.1.7.1.2.3.0",
        eth_link4: "1.3.6.1.2.1.48.1.7.1.2.4.0",
        eth_link5: "1.3.6.1.2.1.48.1.7.1.2.5.0",
        eth_link6: "1.3.6.1.2.1.48.1.7.1.2.6.0",
        eth_link7: "1.3.6.1.2.1.48.1.7.1.2.7.0",
        eth_link8: "1.3.6.1.2.1.48.1.7.1.2.8.0",
    },
    eth_speed:{
      eth_speed1: "1.3.6.1.2.1.48.1.9.1.3.1.0",
      eth_speed2: "1.3.6.1.2.1.48.1.9.1.3.2.0",
      eth_speed3: "1.3.6.1.2.1.48.1.9.1.3.3.0",
      eth_speed4: "1.3.6.1.2.1.48.1.9.1.3.4.0",
      eth_speed5: "1.3.6.1.2.1.48.1.9.1.3.5.0",
      eth_speed6: "1.3.6.1.2.1.48.1.9.1.3.6.0",
      eth_speed7: "1.3.6.1.2.1.48.1.9.1.3.7.0",
      eth_speed8: "1.3.6.1.2.1.48.1.9.1.3.8.0",


    }
  },

  // Tansy_Lite: {
  //   station_info: {
  //     stationIP: "1.3.6.1.2.1.48.1.9.1.4.1.0",
  //     snmpCommunity: "1.3.6.1.2.1.48.1.9.1.5.2.0",
  //     Subnetmask: "1.3.6.1.2.1.48.1.9.1.4.2.0",
  //     Gateway: "1.3.6.1.2.1.48.1.9.1.4.3.0",
  //     Macaddress: "1.3.6.1.2.1.48.1.9.1.4.4.0",
  //     SaveConfig: "1.3.6.1.2.1.48.1.9.1.4.5.0",
  //     Datetime: "1.3.6.1.2.1.48.1.9.1.6.6.0",
  //   },

  //   rstp_info: {
  //     StpPriority: "1.3.6.1.2.1.17.2.2.0",
  //     StpMaxAge: "1.3.6.1.2.1.17.2.12.0",
  //     StpHelloTime: "1.3.6.1.2.1.17.2.13.0",
  //     StpForwardDelay: "1.3.6.1.2.1.17.2.14.0",
  //     Rstp_Default_Age_Time: "1.3.6.1.2.1.17.4.2.0",

  //     Contact: "1.3.6.1.2.1.48.1.9.1.5.3.0",
  //     Location: "1.3.6.1.2.1.48.1.9.1.5.4.0",
  //     System_Name: "1.3.6.1.2.1.48.1.9.1.5.5.0",
  //     Manager_IP: "1.3.6.1.2.1.48.1.9.1.5.6.0",
  //   },

  //   rstp_status: {
  //     rstpState: "1.3.6.1.2.1.17.2.2.0",
  //     topologyChangeCount: "1.3.6.1.2.1.17.2.12.0",
  //     bridgeId: "1.3.6.1.2.1.17.2.5.0",
  //     rootBridgeId: "1.3.6.1.2.1.17.2.5.0",
  //     rootBridgePriority: "1.3.6.1.2.1.17.2.14.0",
  //   },

  //   rstp_port_info: {
  //     state_port1: "1.3.6.1.2.1.17.2.15.1.3.1",
  //     state_port2: "1.3.6.1.2.1.17.2.15.1.3.2",
  //     state_port3: "1.3.6.1.2.1.17.2.15.1.3.3",
  //     state_port4: "1.3.6.1.2.1.17.2.15.1.3.4",
  //     state_port5: "1.3.6.1.2.1.17.2.15.1.3.5",
  //     state_port6: "1.3.6.1.2.1.17.2.15.1.3.6",
  //     state_port7: "1.3.6.1.2.1.17.2.15.1.3.7",
  //     state_port8: "1.3.6.1.2.1.17.2.15.1.3.8",
  //   },
  // },
//  Tansy: {

  Tansy_Lite: {
    station_info: {
      stationIP: "1.3.6.1.2.1.48.1.9.1.1.1.0",
      snmpCommunity: "1.3.6.1.2.1.48.1.9.1.1.5.0",
      Subnetmask: "1.3.6.1.2.1.48.1.9.1.1.2.0",
      Gateway: "1.3.6.1.2.1.48.1.9.1.1.3.0",
      Macaddress: "1.3.6.1.2.1.48.1.9.1.1.4.0",
      SaveConfig: "1.3.6.1.2.1.48.1.9.1.4.5.0",
      Datetime: "1.3.6.1.2.1.48.1.9.1.6.6.0",
      StpPriority: "1.3.6.1.2.1.17.2.2.0",
      StpMaxAge: "1.3.6.1.2.1.17.2.12.0",
      StpHelloTime: "1.3.6.1.2.1.17.2.13.0",
      StpForwardDelay: "1.3.6.1.2.1.17.2.14.0",
      Rstp_Default_Age_Time: "1.3.6.1.2.1.17.4.2.0",

      Contact: "1.3.6.1.2.1.48.1.9.1.1.6.0",
      Location: "1.3.6.1.2.1.48.1.9.1.1.7.0",
      System_Name: "1.3.6.1.2.1.48.1.9.1.1.8.0",
      Manager_IP: "1.3.6.1.2.1.48.1.9.1.1.9.0",  

      saveConfiguration: "1.3.6.1.2.1.48.1.9.1.1.56.0",
      systemReboot: "1.3.6.1.2.1.48.1.9.1.1.57.0",  
      loadDefaultConfiguration: "1.3.6.1.2.1.48.1.9.1.1.58.0"
    },

    rstp_info: {
    
      RstpState:            "1.3.6.1.2.1.48.1.9.1.1.59.0",        // ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_WRITE,     (1:Enable, 2:Disable)
      RstpMaxAge:           "1.3.6.1.2.1.48.1.9.1.1.60.0",        // ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_WRITE,     (Numeric)
      RstpFwdDelay:         "1.3.6.1.2.1.48.1.9.1.1.61.0",        // ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_WRITE,     (Numeric)
      RstpHelloTime:        "1.3.6.1.2.1.48.1.9.1.1.62.0",        // ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_WRITE,     (Numeric)
      RstpAgeTime:          "1.3.6.1.2.1.48.1.9.1.1.63.0",        // ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_WRITE,     (Numeric)
      RstpPriority:         "1.3.6.1.2.1.48.1.9.1.1.64.0",        // ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_WRITE,     (0-32768 in steps of 4096)
      RstpRootID:           "1.3.6.1.2.1.48.1.9.1.1.65.0",        // ASN1_TYPE_OCTET_STRING,   MIB_ACCESS_READ_WRITE,     (MAC Address)
      RstpApplyChanges:     "1.3.6.1.2.1.48.1.9.1.1.66.0",        // ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_WRITE,     (1:Apply Changes)

      Contact: "1.3.6.1.2.1.48.1.9.1.1.6.0",
      Location: "1.3.6.1.2.1.48.1.9.1.1.7.0",
      System_Name: "1.3.6.1.2.1.48.1.9.1.1.8.0",
      Manager_IP: "1.3.6.1.2.1.48.1.9.1.1.9.0",
    },
   
    Ethenet_port_configuration: {
      EthPortNo: "1.3.6.1.2.1.48.1.9.1.1.10.0",

      auto_neg_port1: "1.3.6.1.2.1.48.1.9.1.1.11.0",
      speed_port1: "1.3.6.1.2.1.48.1.9.1.1.12.0",
      duplex_port1: "1.3.6.1.2.1.48.1.9.1.1.13.0",
      flow_port1: "1.3.6.1.2.1.48.1.9.1.1.14.0",
      opmode_port1: "1.3.6.1.2.1.48.1.9.1.1.15.0",
    },
    
    Ethenet_port_status: {

        EthPort1Link:         "1.3.6.1.2.1.48.1.9.1.2.52.0" ,          //,        MIB_ACCESS_READ_ONLY,      (1:UP, 0:DOWN)
        EthPort2Link:         "1.3.6.1.2.1.48.1.9.1.2.53.0" ,          //,        MIB_ACCESS_READ_ONLY,      (1:UP, 0:DOWN)
        EthPort3Link:         "1.3.6.1.2.1.48.1.9.1.2.54.0" ,          //,        MIB_ACCESS_READ_ONLY,      (1:UP, 0:DOWN)
        EthPort4Link:         "1.3.6.1.2.1.48.1.9.1.2.55.0" ,          //,        MIB_ACCESS_READ_ONLY,      (1:UP, 0:DOWN)
        EthPort5Link:         "1.3.6.1.2.1.48.1.9.1.2.56.0" ,          //,        MIB_ACCESS_READ_ONLY,      (1:UP, 0:DOWN)
        EthPort6Link:         "1.3.6.1.2.1.48.1.9.1.2.57.0" ,          //,        MIB_ACCESS_READ_ONLY,      (1:UP, 0:DOWN)
        EthPort7Link:         "1.3.6.1.2.1.48.1.9.1.2.58.0" ,          //,        MIB_ACCESS_READ_ONLY,      (1:UP, 0:DOWN)
        EthPort8Link:         "1.3.6.1.2.1.48.1.9.1.2.59.0" ,          //,        MIB_ACCESS_READ_ONLY,      (1:UP, 0:DOWN)
        EthPort1Speed:        "1.3.6.1.2.1.48.1.9.1.2.60.0" ,          //,        MIB_ACCESS_READ_ONLY,      (0:10Mbps, 1:100Mbps, 2:1000Mbps)
        EthPort2Speed:        "1.3.6.1.2.1.48.1.9.1.2.61.0" ,          //,        MIB_ACCESS_READ_ONLY,      (0:10Mbps, 1:100Mbps, 2:1000Mbps)
        EthPort3Speed:        "1.3.6.1.2.1.48.1.9.1.2.62.0" ,          //,        MIB_ACCESS_READ_ONLY,      (0:10Mbps, 1:100Mbps, 2:1000Mbps)
        EthPort4Speed:        "1.3.6.1.2.1.48.1.9.1.2.63.0" ,          //,        MIB_ACCESS_READ_ONLY,      (0:10Mbps, 1:100Mbps, 2:1000Mbps)
        EthPort5Speed:        "1.3.6.1.2.1.48.1.9.1.2.64.0" ,          //,        MIB_ACCESS_READ_ONLY,      (0:10Mbps, 1:100Mbps, 2:1000Mbps)
        EthPort6Speed:        "1.3.6.1.2.1.48.1.9.1.2.65.0" ,          //,        MIB_ACCESS_READ_ONLY,      (0:10Mbps, 1:100Mbps, 2:1000Mbps)
        EthPort7Speed:        "1.3.6.1.2.1.48.1.9.1.2.66.0" ,          //,        MIB_ACCESS_READ_ONLY,      (0:10Mbps, 1:100Mbps, 2:1000Mbps)
        EthPort8Speed:        "1.3.6.1.2.1.48.1.9.1.2.67.0" ,          //,        MIB_ACCESS_READ_ONLY,      (0:10Mbps, 1:100Mbps, 2:1000Mbps)
        // EthPort1State:        "1.3.6.1.2.1.48.1.9.1.2.68.0" ,          //,        MIB_ACCESS_READ_ONLY,      (1:UP, 2:DOWN)
        // EthPort2State:        "1.3.6.1.2.1.48.1.9.1.2.69.0" ,          //,        MIB_ACCESS_READ_ONLY,      (1:UP, 2:DOWN)
        // EthPort3State:        "1.3.6.1.2.1.48.1.9.1.2.70.0" ,          //,        MIB_ACCESS_READ_ONLY,      (1:UP, 2:DOWN)
        // EthPort4State:        "1.3.6.1.2.1.48.1.9.1.2.71.0" ,          //,        MIB_ACCESS_READ_ONLY,      (1:UP, 2:DOWN)
        // EthPort5State:        "1.3.6.1.2.1.48.1.9.1.2.72.0" ,          //,        MIB_ACCESS_READ_ONLY,      (1:UP, 2:DOWN)
        // EthPort6State:        "1.3.6.1.2.1.48.1.9.1.2.73.0" ,          //,        MIB_ACCESS_READ_ONLY,      (1:UP, 2:DOWN)
        // EthPort7State:        "1.3.6.1.2.1.48.1.9.1.2.74.0" ,          //,        MIB_ACCESS_READ_ONLY,      (1:UP, 2:DOWN)
        // EthPort8State:        "1.3.6.1.2.1.48.1.9.1.2.75.0" ,          //,        MIB_ACCESS_READ_ONLY,      (1:UP, 2:DOWN)
    },

    eth_port_counters: {

      Switch_Port_number: "1.3.6.1.2.1.48.1.9.1.2.38.0",

      Unicast_port1: "1.3.6.1.2.1.48.1.9.1.2.39.0",     
      Broadcast_port1: "1.3.6.1.2.1.48.1.9.1.2.40.0",     
      Multicast_port1: "1.3.6.1.2.1.48.1.9.1.2.41.0",      
      Pause_port1: "1.3.6.1.2.1.48.1.9.1.2.42.0",     
      Undersize_port1: "1.3.6.1.2.1.48.1.9.1.2.43.0",    
      Oversize_port1: "1.3.6.1.2.1.48.1.9.1.2.44.0",     
      RxErr_port1: "1.3.6.1.2.1.48.1.9.1.2.45.0",     
      FCSErr_port1: "1.3.6.1.2.1.48.1.9.1.2.46.0",     

    },

    E1_port_configuration: {

      E1PortNo: "1.3.6.1.2.1.48.1.9.1.1.16.0",  

      E1PCM: "1.3.6.1.2.1.48.1.9.1.1.17.0",
      E1CRC: "1.3.6.1.2.1.48.1.9.1.1.18.0",
      E1StdbyPri: "1.3.6.1.2.1.48.1.9.1.1.19.0",
      E1StdbySec: "1.3.6.1.2.1.48.1.9.1.1.20.0",
    
    },

    optical_interface_configuration: {
        
      DxcStream1: "1.3.6.1.2.1.48.1.9.1.1.21.0",
      DxcStream2: "1.3.6.1.2.1.48.1.9.1.1.22.0",
      DxcStream3: "1.3.6.1.2.1.48.1.9.1.1.23.0",
      DxcStream4: "1.3.6.1.2.1.48.1.9.1.1.24.0",
      DxcStream5: "1.3.6.1.2.1.48.1.9.1.1.25.0",
      DxcStream6: "1.3.6.1.2.1.48.1.9.1.1.26.0",
      DxcStream7: "1.3.6.1.2.1.48.1.9.1.1.27.0",
      DxcStream8: "1.3.6.1.2.1.48.1.9.1.1.28.0",

      E1Stream1: "1.3.6.1.2.1.48.1.9.1.1.29.0",
      E1Stream2: "1.3.6.1.2.1.48.1.9.1.1.30.0",
      E1Stream3: "1.3.6.1.2.1.48.1.9.1.1.31.0",
      E1Stream4: "1.3.6.1.2.1.48.1.9.1.1.32.0",
      E1Stream5: "1.3.6.1.2.1.48.1.9.1.1.33.0",
      E1Stream6: "1.3.6.1.2.1.48.1.9.1.1.34.0",
      E1Stream7: "1.3.6.1.2.1.48.1.9.1.1.35.0",
      E1Stream8: "1.3.6.1.2.1.48.1.9.1.1.36.0",

      DeviceMode: "1.3.6.1.2.1.48.1.9.1.1.37.0",
      DeviceAddr: "1.3.6.1.2.1.48.1.9.1.1.38.0",

    },

    vlan_configuration: {
      VlanGroup:"1.3.6.1.2.1.48.1.9.1.1.67.0",             //           ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_WRITE,     (1-10)
      VlanGroupMembers: "1.3.6.1.2.1.48.1.9.1.1.68.0",     //           ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_WRITE,     (0x01-0x7FF)
    },
    optical_logical_eth_status: {
        
      OPT1A_LOS: "1.3.6.1.2.1.48.1.9.1.2.14.0",
      OPT1A_LOF: "1.3.6.1.2.1.48.1.9.1.2.15.0",
      OPT1A_LE: "1.3.6.1.2.1.48.1.9.1.2.16.0",
      OPT1A_BER: "1.3.6.1.2.1.48.1.9.1.2.17.0",
      
      OPT1B_LOS: "1.3.6.1.2.1.48.1.9.1.2.18.0",
      OPT1B_LOF: "1.3.6.1.2.1.48.1.9.1.2.19.0",
      OPT1B_LE: "1.3.6.1.2.1.48.1.9.1.2.20.0",
      OPT1B_BER: "1.3.6.1.2.1.48.1.9.1.2.21.0",
      
      OPT2A_LOS: "1.3.6.1.2.1.48.1.9.1.2.22.0",
      OPT2A_LOF: "1.3.6.1.2.1.48.1.9.1.2.23.0",
      OPT2A_LE: "1.3.6.1.2.1.48.1.9.1.2.24.0",
      OPT2A_BER: "1.3.6.1.2.1.48.1.9.1.2.25.0",
      
      OPT2B_LOS: "1.3.6.1.2.1.48.1.9.1.2.26.0",
      OPT2B_LOF: "1.3.6.1.2.1.48.1.9.1.2.27.0",
      OPT2B_LE: "1.3.6.1.2.1.48.1.9.1.2.28.0",
      OPT2B_BER: "1.3.6.1.2.1.48.1.9.1.2.29.0",
      
    },

    clock_configuration: {
      PrimaryClock: "1.3.6.1.2.1.48.1.9.1.1.39.0",
      SecondaryClock: "1.3.6.1.2.1.48.1.9.1.1.40.0",
      
      slot1_polarity: "1.3.6.1.2.1.48.1.9.1.1.41.0",
      slot2_polarity: "1.3.6.1.2.1.48.1.9.1.1.42.0",
      slot3_polarity: "1.3.6.1.2.1.48.1.9.1.1.43.0",
      slot4_polarity: "1.3.6.1.2.1.48.1.9.1.1.44.0",
      slot5_polarity: "1.3.6.1.2.1.48.1.9.1.1.45.0",
      slot6_polarity: "1.3.6.1.2.1.48.1.9.1.1.46.0",
      slot7_polarity: "1.3.6.1.2.1.48.1.9.1.1.47.0",
      slot8_polarity: "1.3.6.1.2.1.48.1.9.1.1.48.0",
      
    },

    E1_pot_Status: {

      e1Port1Link: "1.3.6.1.2.1.48.1.9.1.2.1.0",
      e1Port2Link: "1.3.6.1.2.1.48.1.9.1.2.2.0",
      e1Port3Link: "1.3.6.1.2.1.48.1.9.1.2.3.0",
      e1Port4Link: "1.3.6.1.2.1.48.1.9.1.2.4.0",
      e1Port5Link: "1.3.6.1.2.1.48.1.9.1.2.5.0",
      e1Port6Link: "1.3.6.1.2.1.48.1.9.1.2.6.0",
      e1Port7Link: "1.3.6.1.2.1.48.1.9.1.2.7.0",
      e1Port8Link: "1.3.6.1.2.1.48.1.9.1.2.8.0",
    },

    dxcStatus: {

      DxcE1PortNo: "1.3.6.1.2.1.48.1.9.1.2.9.0",

      dxcPort1Link: "1.3.6.1.2.1.48.1.9.1.2.10.0",
      e1Port1AIS: "1.3.6.1.2.1.48.1.9.1.2.11.0",
      e1Port1RALM: "1.3.6.1.2.1.48.1.9.1.2.12.0",
      e1Port1LOF: "1.3.6.1.2.1.48.1.9.1.2.13.0",
    
    },

    EM_status: {

      Slot1_Info: "1.3.6.1.2.1.48.1.9.1.2.30.0",
      Slot2_Info: "1.3.6.1.2.1.48.1.9.1.2.31.0",
      Slot3_Info: "1.3.6.1.2.1.48.1.9.1.2.32.0",
      Slot4_Info: "1.3.6.1.2.1.48.1.9.1.2.33.0",
      Slot5_Info: "1.3.6.1.2.1.48.1.9.1.2.34.0",
      Slot6_Info: "1.3.6.1.2.1.48.1.9.1.2.35.0",
      Slot7_Info: "1.3.6.1.2.1.48.1.9.1.2.36.0",
      Slot8_Info: "1.3.6.1.2.1.48.1.9.1.2.37.0",

    },

    Slot_status: {

      Slot1_Info: "1.3.6.1.2.1.48.1.9.1.2.30.0",
      Slot2_Info: "1.3.6.1.2.1.48.1.9.1.2.31.0",
      Slot3_Info: "1.3.6.1.2.1.48.1.9.1.2.32.0",
      Slot4_Info: "1.3.6.1.2.1.48.1.9.1.2.33.0",
      Slot5_Info: "1.3.6.1.2.1.48.1.9.1.2.34.0",
      Slot6_Info: "1.3.6.1.2.1.48.1.9.1.2.35.0",
      Slot7_Info: "1.3.6.1.2.1.48.1.9.1.2.36.0",
      Slot8_Info: "1.3.6.1.2.1.48.1.9.1.2.37.0",

    },

    Slot_info: {

      Slot_no: "1.3.6.1.2.1.48.1.9.1.3.1.0",
      PortNo: "1.3.6.1.2.1.48.1.9.1.3.2.0",
      EnMInputGain: "1.3.6.1.2.1.48.1.9.1.3.3.0",
      EnMOutputGain: "1.3.6.1.2.1.48.1.9.1.3.4.0",

      EnMRunningMedia: "1.3.6.1.2.1.48.1.9.1.3.75.0",  //read only     // (1:QUAD: 2:Optical)
      EnMQuadMode: "1.3.6.1.2.1.48.1.9.1.3.5.0",
      EnMQuadStatus: "1.3.6.1.2.1.48.1.9.1.3.6.0", //read only

      ScadaE1P1Framing:     "1.3.6.1.2.1.48.1.9.1.3.7.0",   //  (1:Unframe: 2:PCM31: 3:PCM30)
      ScadaE1P1Speed:       "1.3.6.1.2.1.48.1.9.1.3.8.0",   //  (0:2048Kbps: 1-31: x64Kbps) 
      ScadaE1P1CRC:         "1.3.6.1.2.1.48.1.9.1.3.9.0",   //  (0:Disbaled: 1: Enabled)
      ScadaE1P1Clock:       "1.3.6.1.2.1.48.1.9.1.3.10.0",  //  (1:Int Clk: 2:Rec from E1)
      ScadaE1P2Framing:     "1.3.6.1.2.1.48.1.9.1.3.11.0",  //  (1:Unframe: 2:PCM31: 3:PCM30)   
      ScadaE1P2Speed:       "1.3.6.1.2.1.48.1.9.1.3.12.0",  //  (0:2048Kbps: 1-31: x64Kbps) 
      ScadaE1P2CRC:         "1.3.6.1.2.1.48.1.9.1.3.13.0",  //  (0:Disbaled: 1: Enabled)
      ScadaE1P2Clock:       "1.3.6.1.2.1.48.1.9.1.3.14.0",  //  (1:Int Clk: 2:Rec from E1)
      ScadaE1DevPriority:   "1.3.6.1.2.1.48.1.9.1.3.15.0",  //  (0-32768 in steps of 4096)
      ScadaE1ApplyChanges:  "1.3.6.1.2.1.48.1.9.1.3.16.0",  //  (1:Apply Changes)
      ETHSpeed:             "1.3.6.1.2.1.48.1.9.1.3.17.0",  //  (0:2048Kbps: 1-31: x64Kbps)
      ETHStartingTS:        "1.3.6.1.2.1.48.1.9.1.3.18.0",  //  (1-15: 17-31)
      ETHE1ChannelNo:       "1.3.6.1.2.1.48.1.9.1.3.19.0",  //  (1-8)
      EthRSTPState:         "1.3.6.1.2.1.48.1.9.1.3.20.0",  //  (1:Enable: 2:Disable)
      EthP1Protection:      "1.3.6.1.2.1.48.1.9.1.3.21.0",  //  (1:Enable: 2:Disable)
      EthP2Protection:      "1.3.6.1.2.1.48.1.9.1.3.22.0",  //  (1:Enable: 2:Disable)
      EthP3Protection:      "1.3.6.1.2.1.48.1.9.1.3.23.0",  //  (1:Enable: 2:Disable)
      EthDevicePriority:    "1.3.6.1.2.1.48.1.9.1.3.24.0",  //  (0-32768 in steps of 4096)
      EthApplyConfChanges:  "1.3.6.1.2.1.48.1.9.1.3.25.0",  //  (1:Apply Changes)
      RS232Speed:           "1.3.6.1.2.1.48.1.9.1.3.26.0",  //  (0:2048Kbps: 1-31: x64Kbps)
      RS232StartingTS:      "1.3.6.1.2.1.48.1.9.1.3.27.0",  //  (1-15: 17-31)
      RS232E1ChannelNo:     "1.3.6.1.2.1.48.1.9.1.3.28.0",  //  (1-8)
      V35Speed:             "1.3.6.1.2.1.48.1.9.1.3.29.0",  //  (0:2048Kbps: 1-31: x64Kbps)
      V35StartingTS:        "1.3.6.1.2.1.48.1.9.1.3.30.0",  //  (1-15: 17-31)
      V35E1ChannelNo:       "1.3.6.1.2.1.48.1.9.1.3.31.0",  //  (1-8)
      V35TxClkPol:          "1.3.6.1.2.1.48.1.9.1.3.32.0",  //  (1:Normal: 2:Inverted)
      V35RxClkPol:          "1.3.6.1.2.1.48.1.9.1.3.33.0",  //  (1:Normal, 2:Inverted)
 
      TWO_E1RstpState:         "1.3.6.1.2.1.48.1.9.1.3.34.0",  //    ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_ONLY,      (1:UP, 2:DOWN)
      TWO_E1RstpTopChngCnt:    "1.3.6.1.2.1.48.1.9.1.3.35.0",  //    ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_ONLY,      (32 bit Counter)
      TWO_E1RstpBridgeId:      "1.3.6.1.2.1.48.1.9.1.3.36.0",  //    ASN1_TYPE_OCTET_STRING,   MIB_ACCESS_READ_ONLY,      (string format ex: ab:cd:ef:12:34:56)
      TWO_E1RstpRootBridgeId:  "1.3.6.1.2.1.48.1.9.1.3.37.0",  //    ASN1_TYPE_OCTET_STRING,   MIB_ACCESS_READ_ONLY,      (string format ex: ab:cd:ef:12:34:56)
      TWO_E1RstpBridgePriorty: "1.3.6.1.2.1.48.1.9.1.3.38.0",  //    ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_WRITE,     (0-32768 in steps of 4096)
      TWO_E1RstpP1Link:        "1.3.6.1.2.1.48.1.9.1.3.39.0",  //    ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_ONLY,      (1:UP, 2:DOWN)
      TWO_E1RstpP1Ais:         "1.3.6.1.2.1.48.1.9.1.3.40.0",  //    ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_ONLY,      (0:Off, 1:On)
      TWO_E1RstpP1Ral:         "1.3.6.1.2.1.48.1.9.1.3.41.0",  //    ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_ONLY,      (0:Off, 1:On)
      TWO_E1RstpP1Flos:        "1.3.6.1.2.1.48.1.9.1.3.42.0",  //    ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_ONLY,      (0:Off, 1:On)
      TWO_E1RstpP1Status:      "1.3.6.1.2.1.48.1.9.1.3.43.0",  //    ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_ONLY,      (0:Off, 1:On)
      TWO_E1RstpP1Role:        "1.3.6.1.2.1.48.1.9.1.3.44.0",  //    ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_ONLY,      (0:Off, 1:On)
      TWO_E1RstpP1IngCost:     "1.3.6.1.2.1.48.1.9.1.3.45.0",  //    ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_ONLY,      (32 bit Counter)
      TWO_E1RstpP1EgCost:      "1.3.6.1.2.1.48.1.9.1.3.46.0",  //    ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_ONLY,      (32 bit Counter)
      TWO_E1RstpP2Link:        "1.3.6.1.2.1.48.1.9.1.3.47.0",  //    ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_ONLY,      (1:UP, 2:DOWN)
      TWO_E1RstpP2Ais:         "1.3.6.1.2.1.48.1.9.1.3.48.0",  //    ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_ONLY,      (0:Off, 1:On)
      TWO_E1RstpP2Ral:         "1.3.6.1.2.1.48.1.9.1.3.49.0",  //    ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_ONLY,      (0:Off, 1:On)
      TWO_E1RstpP2Flos:        "1.3.6.1.2.1.48.1.9.1.3.50.0",  //    ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_ONLY,      (0:Off, 1:On)
      TWO_E1RstpP2Status:      "1.3.6.1.2.1.48.1.9.1.3.51.0",  //    ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_ONLY,      (0:Off, 1:On)
      TWO_E1RstpP2Role:        "1.3.6.1.2.1.48.1.9.1.3.52.0",  //    ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_ONLY,      (0:Off, 1:On)
      TWO_E1RstpP2IngCost:     "1.3.6.1.2.1.48.1.9.1.3.53.0",  //    ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_ONLY,      (32 bit Counter)
      TWO_E1RstpP2EgCost:      "1.3.6.1.2.1.48.1.9.1.3.54.0",  //    ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_ONLY,      (32 bit Counter)

      EthRstpState: "1.3.6.1.2.1.48.1.9.1.3.55.0",
      EthRstpTopChngCnt: "1.3.6.1.2.1.48.1.9.1.3.56.0",
      EthRstpBridgeId: "1.3.6.1.2.1.48.1.9.1.3.57.0",
      EthRstpRootBridgeId: "1.3.6.1.2.1.48.1.9.1.3.58.0",
      EthRstpBridgePriorty: "1.3.6.1.2.1.48.1.9.1.3.59.0",

      EthRstpP1Link: "1.3.6.1.2.1.48.1.9.1.3.60.0",           //     (1:UP, 2:DOWN)
      EthRstpP1Status: "1.3.6.1.2.1.48.1.9.1.3.61.0",         //     (0:Off, 1:On)
      EthRstpP1Role: "1.3.6.1.2.1.48.1.9.1.3.62.0",           //     (0:Off, 1:On)
      EthRstpP1IngCost: "1.3.6.1.2.1.48.1.9.1.3.63.0",        //     (32 bit Counter)
      EthRstpP1EgCost: "1.3.6.1.2.1.48.1.9.1.3.64.0",         //     (32 bit Counter)
      EthRstpP2Link: "1.3.6.1.2.1.48.1.9.1.3.65.0",           //     (1:UP, 2:DOWN)
      EthRstpP2Status: "1.3.6.1.2.1.48.1.9.1.3.66.0",         //     (0:Off, 1:On)
      EthRstpP2Role: "1.3.6.1.2.1.48.1.9.1.3.67.0",           //     (0:Off, 1:On)
      EthRstpP2IngCost: "1.3.6.1.2.1.48.1.9.1.3.68.0",        //     (32 bit Counter)
      EthRstpP2EgCost: "1.3.6.1.2.1.48.1.9.1.3.69.0",         //     (32 bit Counter)
      EthRstpP3Link: "1.3.6.1.2.1.48.1.9.1.3.70.0",           //     (1:UP, 2:DOWN)
      EthRstpP3Status: "1.3.6.1.2.1.48.1.9.1.3.71.0",         //     (0:Off, 1:On)
      EthRstpP3Role: "1.3.6.1.2.1.48.1.9.1.3.72.0",           //     (0:Off, 1:On)
      EthRstpP3IngCost: "1.3.6.1.2.1.48.1.9.1.3.73.0",        //     (32 bit Counter)
      EthRstpP3EgCost: "1.3.6.1.2.1.48.1.9.1.3.74.0",   

    },

    EM_card_status: {
      EM_Port1_E1: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      EM_Port1_Timeslot: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      EM_Port1_InputGain: "1.3.6.1.2.1.48.1.9.1.1.10.0", 
      EM_Port1_OutputGain: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      
      EM_Port2_E1: "1.3.6.1.2.1.48.1.9.1.1.10.0", 
      EM_Port2_Timeslot: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      EM_Port2_InputGain: "1.3.6.1.2.1.48.1.9.1.1.10.0", 
      EM_Port2_OutputGain: "1.3.6.1.2.1.48.1.9.1.1.10.0",

      EM_Port3_E1 : "1.3.6.1.2.1.48.1.9.1.1.10.0",
      EM_Port3_Timeslot: "1.3.6.1.2.1.48.1.9.1.1.10.0", 
      EM_Port3_InputGain: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      EM_Port3_OutputGain: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      
      EM_Port4_E1: "1.3.6.1.2.1.48.1.9.1.1.10.0", 
      EM_Port4_Timeslot: "1.3.6.1.2.1.48.1.9.1.1.10.0", 
      EM_Port4_InputGain: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      EM_Port4_OutputGain: "1.3.6.1.2.1.48.1.9.1.1.10.0",

      EM_Port1_RunningMedia: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      EM_Port1_QuadStatus: "1.3.6.1.2.1.48.1.9.1.1.10.0", 
      EM_Port1_ModemMode: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      
      EM_Port2_RunningMedia: "1.3.6.1.2.1.48.1.9.1.1.10.0", 
      EM_Port2_QuadStatus: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      EM_Port2_ModemMode: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      
      EM_Port3_RunningMedia: "1.3.6.1.2.1.48.1.9.1.1.10.0", 
      EM_Port3_QuadStatus: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      EM_Port3_ModemMode : "1.3.6.1.2.1.48.1.9.1.1.10.0",
          
      EM_Port4_RunningMedia: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      EM_Port4_QuadStatus: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      EM_Port4_ModemMode: "1.3.6.1.2.1.48.1.9.1.1.10.0",
    },

    fxsfxo_status: {

      FXS_Port1_E1: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      FXS_Port2_E1: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      FXS_Port3_E1: "1.3.6.1.2.1.48.1.9.1.1.10.0", 
      FXS_Port4_E1: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      
      FXS_Port5_E1: "1.3.6.1.2.1.48.1.9.1.1.10.0", 
      FXS_Port6_E1: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      FXS_Port7_E1: "1.3.6.1.2.1.48.1.9.1.1.10.0", 
      FXS_Port8_E1: "1.3.6.1.2.1.48.1.9.1.1.10.0",

      FXS_Port1_Timeslot: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      FXS_Port2_Timeslot: "1.3.6.1.2.1.48.1.9.1.1.10.0", 
      FXS_Port3_Timeslot: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      FXS_Port4_Timeslot: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      
      FXS_Port5_Timeslot: "1.3.6.1.2.1.48.1.9.1.1.10.0", 
      FXS_Port6_Timeslot: "1.3.6.1.2.1.48.1.9.1.1.10.0", 
      FXS_Port7_Timeslot: "1.3.6.1.2.1.48.1.9.1.1.10.0",
      FXS_Port8_Timeslot: "1.3.6.1.2.1.48.1.9.1.1.10.0",
          
    },

    rstp_status: {
     
      RstpState:            "1.3.6.1.2.1.48.1.9.1.1.59.0",        // ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_WRITE,     (1:Enable, 2:Disable)    
      Topology_Change_Count:  "1.3.6.1.2.1.48.1.9.1.2.76.0",    
      Bridge_ID:            "1.3.6.1.2.1.48.1.9.1.1.65.0",  
      //RstpAgeTime:          "1.3.6.1.2.1.48.1.9.1.1.63.0",        // ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_WRITE,     (Numeric)       
      RstpRootID:           "1.3.6.1.2.1.48.1.9.1.2.77.0",        // ASN1_TYPE_OCTET_STRING,   MIB_ACCESS_READ_WRITE,     (MAC Address)
      RstpPriority:         "1.3.6.1.2.1.48.1.9.1.2.78.0",        // ASN1_TYPE_INTEGER,        MIB_ACCESS_READ_WRITE,     (0-32768 in steps of 4096)
      
      RSTP_Port1_State: "1.3.6.1.2.1.48.1.9.1.2.68.0",
      RSTP_Port2_State: "1.3.6.1.2.1.48.1.9.1.2.69.0",
      RSTP_Port3_State: "1.3.6.1.2.1.48.1.9.1.2.70.0",
      RSTP_Port4_State: "1.3.6.1.2.1.48.1.9.1.2.71.0",
      RSTP_Port5_State: "1.3.6.1.2.1.48.1.9.1.2.72.0",
      RSTP_Port6_State: "1.3.6.1.2.1.48.1.9.1.2.73.0",
      RSTP_Port7_State: "1.3.6.1.2.1.48.1.9.1.2.74.0",
      RSTP_Port8_State: "1.3.6.1.2.1.48.1.9.1.2.75.0",
    },

    Ethernet_status: {
      ETHSpeed: "1.3.6.1.2.1.48.1.9.1.3.17.0",
      ETHStartingTS:   "1.3.6.1.2.1.48.1.9.1.3.18.0",     
      ETHE1ChannelNo:  "1.3.6.1.2.1.48.1.9.1.3.19.0",        
      EthRSTPState:    "1.3.6.1.2.1.48.1.9.1.3.20.0",        
      EthP1Protection: "1.3.6.1.2.1.48.1.9.1.3.21.0",          
      EthP2Protection: "1.3.6.1.2.1.48.1.9.1.3.22.0",     
      EthP3Protection: "1.3.6.1.2.1.48.1.9.1.3.23.0",
      EthDevicePriority: "1.3.6.1.2.1.48.1.9.1.3.24.0",
    },

    timeslot_mapping: {
      //SET Oids
            
      select_stream: "1.3.6.1.2.1.48.1.9.1.2.47.0",
      time_slot: "1.3.6.1.2.1.48.1.9.1.2.48.0",

      select_slot: "1.3.6.1.2.1.48.1.9.1.2.49.0",

      slot1_info:"1.3.6.1.2.1.48.1.9.1.2.30.0",
      slot2_info:"1.3.6.1.2.1.48.1.9.1.2.31.0",
      slot3_info:"1.3.6.1.2.1.48.1.9.1.2.32.0",
      slot4_info:"1.3.6.1.2.1.48.1.9.1.2.33.0",
      slot5_info:"1.3.6.1.2.1.48.1.9.1.2.34.0",
      slot6_info:"1.3.6.1.2.1.48.1.9.1.2.35.0",
      slot7_info:"1.3.6.1.2.1.48.1.9.1.2.36.0",
      slot8_info:"1.3.6.1.2.1.48.1.9.1.2.37.0",

      dest_channel:"1.3.6.1.2.1.48.1.9.1.2.50.0",

      select_stream_save: "1.3.6.1.2.1.48.1.9.1.1.49.0",

      time_slot_start:"1.3.6.1.2.1.48.1.9.1.1.50.0",
      time_slot_end:"1.3.6.1.2.1.48.1.9.1.1.51.0",
      
      select_slot_save:"1.3.6.1.2.1.48.1.9.1.1.52.0",
      dest_channel_save:"1.3.6.1.2.1.48.1.9.1.1.53.0",
      map_unmap:"1.3.6.1.2.1.48.1.9.1.1.54.0",   // 1 for map and 2 for unmap
      clear_mapping:"1.3.6.1.2.1.48.1.9.1.1.55.0",

    },

    EthPort_status:{

        EthPort1Link:"1.3.6.1.2.1.48.1.9.1.2.52.0" ,         
        EthPort2Link:"1.3.6.1.2.1.48.1.9.1.2.53.0",                
        EthPort3Link:"1.3.6.1.2.1.48.1.9.1.2.54.0",          
        EthPort4Link:"1.3.6.1.2.1.48.1.9.1.2.55.0",          
        EthPort5Link:"1.3.6.1.2.1.48.1.9.1.2.56.0",          
        EthPort6Link:"1.3.6.1.2.1.48.1.9.1.2.57.0",          
        EthPort7Link:"1.3.6.1.2.1.48.1.9.1.2.58.0",           
        EthPort8Link:"1.3.6.1.2.1.48.1.9.1.2.59.0",  
    },
     
    Ethernet_traps: {
      ethernet_trap1: "1.3.6.1.2.1.48.0.41",
      ethernet_trap2: "1.3.6.1.2.1.48.0.42",
      ethernet_trap3: "1.3.6.1.2.1.48.0.43",
      ethernet_trap4: "1.3.6.1.2.1.48.0.44",
      ethernet_trap5: "1.3.6.1.2.1.48.0.45",
      ethernet_trap6: "1.3.6.1.2.1.48.0.46",
      ethernet_trap7: "1.3.6.1.2.1.48.0.47",
      ethernet_trap8: "1.3.6.1.2.1.48.0.48",
      ethernet_trap9: "1.3.6.1.2.1.48.0.49",
      ethernet_trap10: "1.3.6.1.2.1.48.0.50",
      ethernet_trap11: "1.3.6.1.2.1.48.0.51",
      ethernet_trap12: "1.3.6.1.2.1.48.0.52",
      ethernet_trap13: "1.3.6.1.2.1.48.0.53",
      ethernet_trap14: "1.3.6.1.2.1.48.0.54",
      ethernet_trap15: "1.3.6.1.2.1.48.0.55",
      ethernet_trap16: "1.3.6.1.2.1.48.0.56",

    },
    E1_traps: {
      e1_trap1: "1.3.6.1.2.1.48.0.25",
      e1_trap2: "1.3.6.1.2.1.48.0.26",
      e1_trap3: "1.3.6.1.2.1.48.0.27",
      e1_trap4: "1.3.6.1.2.1.48.0.28",
      e1_trap5: "1.3.6.1.2.1.48.0.29",
      e1_trap6: "1.3.6.1.2.1.48.0.30",
      e1_trap7: "1.3.6.1.2.1.48.0.31",
      e1_trap8: "1.3.6.1.2.1.48.0.32",
      e1_trap9: "1.3.6.1.2.1.48.0.33",
      e1_trap10: "1.3.6.1.2.1.48.0.34",
      e1_trap11: "1.3.6.1.2.1.48.0.35",
      e1_trap12: "1.3.6.1.2.1.48.0.36",
      e1_trap13: "1.3.6.1.2.1.48.0.37",
      e1_trap14: "1.3.6.1.2.1.48.0.38",
      e1_trap15: "1.3.6.1.2.1.48.0.39",
      e1_trap16: "1.3.6.1.2.1.48.0.40",
    },
    Optical_traps: {
      optical_trap1: "1.3.6.1.2.1.48.0.5",
      optical_trap2: "1.3.6.1.2.1.48.0.6",
      optical_trap3: "1.3.6.1.2.1.48.0.10",
      optical_trap4: "1.3.6.1.2.1.48.0.11",
      optical_trap5: "1.3.6.1.2.1.48.0.15",
      optical_trap6: "1.3.6.1.2.1.48.0.16",
      optical_trap7: "1.3.6.1.2.1.48.0.20",
      optical_trap8: "1.3.6.1.2.1.48.0.21",
    },

},
  
};
