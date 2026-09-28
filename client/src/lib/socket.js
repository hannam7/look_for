import { io } from 'socket.io-client';
import { API_URL } from './api';

// 로그인 사용자당 하나의 소켓 연결
let socket = null;

export const connectSocket = (token) => {
  if (socket) socket.disconnect();
  socket = io(API_URL, { auth: { token }, transports: ['websocket', 'polling'] });
  return socket;
};

export const getSocket = () => socket;

export const disconnectSocket = () => {
  if (socket) socket.disconnect();
  socket = null;
};
