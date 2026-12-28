export const DEVICE_CATALOG = {
  // 'Lan Extender': {
  //   models: ['5022', '5040', '5080'],
  // },
  // 'Ethernet Switch': {
  //   models: ['4Port', '8Port'],
  // },
  Tansy: {
    models: ['Tansy Lite'],
  },
};

export function getDeviceTypes() {
  return Object.keys(DEVICE_CATALOG);
}

export function getModelsForDeviceType(deviceType) {
  if (!deviceType) return [];
  return DEVICE_CATALOG[deviceType]?.models ?? [];
}

