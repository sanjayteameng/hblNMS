import { useState, useEffect, useCallback } from 'react';

const usePingCheck = (socket) => {
  const [pingStatus, setPingStatus] = useState({
    primary: { isReachable: null, isChecking: false },
    secondary: { isReachable: null, isChecking: false },
  });

  // Function to check ping status for a single IP
  const checkPingStatus = useCallback((ip, type) => {
    return new Promise((resolve) => {
      if (!ip || !socket) {
        setPingStatus((prev) => ({
          ...prev,
          [type]: { isReachable: false, isChecking: false },
        }));
        resolve(false);
        return;
      }

      setPingStatus((prev) => ({
        ...prev,
        [type]: { ...prev[type], isChecking: true },
      }));

      const timeoutId = setTimeout(() => {
        socket.off('icmpPingUpdate');
        socket.off('icmpError');
        setPingStatus((prev) => ({
          ...prev,
          [type]: { isReachable: false, isChecking: false },
        }));
        resolve(false);
      }, 5000);

      socket.emit('startIcmpPing', { ipAddress: ip, count: 1 });

      const handlePingUpdate = (data) => {
        if (data.ip === ip) {
          clearTimeout(timeoutId);
          socket.off('icmpPingUpdate');
          socket.off('icmpError');
          const isReachable = data.status === 'Alive';
          setPingStatus((prev) => ({
            ...prev,
            [type]: { isReachable, isChecking: false },
          }));
          resolve(isReachable);
        }
      };

      const handlePingError = (data) => {
        clearTimeout(timeoutId);
        socket.off('icmpPingUpdate');
        socket.off('icmpError');
        setPingStatus((prev) => ({
          ...prev,
          [type]: { isReachable: false, isChecking: false },
        }));
        resolve(false);
      };

      socket.on('icmpPingUpdate', handlePingUpdate);
      socket.on('icmpError', handlePingError);
    });
  }, [socket]);

  // Function to check both primary and secondary IPs
  const checkIps = useCallback(async (primaryIp, secondaryIp = null) => {
    try {
      const primaryResult = await checkPingStatus(primaryIp, 'primary');
      let secondaryResult = true;
      if (secondaryIp && secondaryIp !== '0.0.0.0') {
        secondaryResult = await checkPingStatus(secondaryIp, 'secondary');
      }
      // console.log(primaryIp, secondaryIp)
      return primaryResult && secondaryResult;
    } catch (error) {
      console.error('Error checking IPs:', error);
      setPingStatus({
        primary: { isReachable: false, isChecking: false },
        secondary: { isReachable: false, isChecking: false },
      });
      return false;
    }
  }, [checkPingStatus]);

  // Cleanup socket listeners on unmount
  useEffect(() => {
    return () => {
      if (socket) {
        socket.off('icmpPingUpdate');
        socket.off('icmpError');
      }
    };
  }, [socket]);

  return { checkIps, pingStatus };
};

export default usePingCheck;