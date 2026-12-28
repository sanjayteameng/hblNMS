import React, { createContext, useState, useEffect, useCallback, useRef } from 'react';
import io from 'socket.io-client';
import { API_BASE_URL } from '../config'; // Assuming you have a config file

export const LogContext = createContext();

export const LogProvider = ({ children }) => {
    const [frontendLogs, setFrontendLogs] = useState([]);
    const socket = useRef(null); // Use useRef to persist the socket instance

    useEffect(() => {
    //   console.log('LogProvider mounted');

        socket.current = io(API_BASE_URL); // Connect to your backend only once

        socket.current.on('connect', () => {
            // console.log('Connected to Socket.IO for logs');
        });

        // Listen for the initial batch of logs from the server
        socket.current.on('initialLogs', (initialLogs) => {
            // console.log('Received initial logs:', initialLogs);
            setFrontendLogs(initialLogs); // Update state with initial logs
        });

        socket.current.on('newLog', (newLog) => {
            setFrontendLogs(prevLogs => [...prevLogs, newLog]);
        });

        socket.current.on('disconnect', () => {
            // console.log('Disconnected from Socket.IO for logs');
        });

        return () => {
        //   console.log('LogProvider unmounted');

            if (socket.current) {
                socket.current.off('connect');
                socket.current.off('initialLogs');
                socket.current.off('newLog');
                socket.current.off('disconnect');
                socket.current.disconnect();
            }
        };
    },); // Empty dependency array ensures this runs only once

    const addFrontendLog = useCallback((description, userName) => {
        const logEntry = { timestamp: new Date().toISOString(), description, userName };
        if (socket.current) {
            socket.current.emit('addLog', logEntry); // Emit the log to the backend
        }
    },); // Empty dependency array as it doesn't depend on state that changes frequently

    return (
        <LogContext.Provider value={{ frontendLogs, addFrontendLog }}>
            {children}
        </LogContext.Provider>
    );
};