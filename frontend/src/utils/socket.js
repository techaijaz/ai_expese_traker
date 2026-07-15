import { io } from 'socket.io-client';
import { getBackendOrigin } from '@/utils/backendOrigin';

let socket = null;

export const initSocket = (token) => {
  if (!socket) {
    socket = io(getBackendOrigin(), {
      auth: {
        token: `Bearer ${token}`
      }
    });

    socket.on('connect', () => {
      console.log('Connected to real-time notification service');
    });

    socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
    });
  }
  return socket;
};

export const getSocket = () => socket;

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
