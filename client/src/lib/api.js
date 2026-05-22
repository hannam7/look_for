const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

// 토큰 관리
export const getToken = () => localStorage.getItem('token');
export const setToken = (t) => localStorage.setItem('token', t);
export const removeToken = () => localStorage.removeItem('token');
export const getUser = () => JSON.parse(localStorage.getItem('user') || 'null');
export const setUser = (u) => localStorage.setItem('user', JSON.stringify(u));
export const removeUser = () => localStorage.removeItem('user');

// 공통 fetch
const req = async (path, options = {}) => {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '오류가 발생했습니다.');
  return data;
};

// 인증
export const sendCode = (phone) =>
  req('/api/auth/send-code', { method: 'POST', body: JSON.stringify({ phone }) });

export const verifyCode = (phone, code) =>
  req('/api/auth/verify-code', { method: 'POST', body: JSON.stringify({ phone, code }) });

export const fetchMe = () => req('/api/auth/me');

// 분실물
export const fetchItems = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return req(`/api/items${qs ? '?' + qs : ''}`);
};

export const fetchItem = (id) => req(`/api/items/${id}`);

export const createItem = (data) =>
  req('/api/items', { method: 'POST', body: JSON.stringify(data) });

export const deleteItem = (id) =>
  req(`/api/items/${id}`, { method: 'DELETE' });

export const fetchMyItems = () => req('/api/items/user/mine');

export const fetchHashtags = () => req('/api/items/hashtags');

// 채팅
export const fetchRooms = () => req('/api/chat/rooms');

export const createRoom = (item_id) =>
  req('/api/chat/rooms', { method: 'POST', body: JSON.stringify({ item_id }) });

export const fetchMessages = (roomId) =>
  req(`/api/chat/rooms/${roomId}/messages`);

export const resolveRoom = (roomId) =>
  req(`/api/chat/rooms/${roomId}/resolve`, { method: 'POST' });

// 북마크
export const fetchBookmarks = () => req('/api/bookmarks');

export const addBookmark = (itemId) =>
  req(`/api/bookmarks/${itemId}`, { method: 'POST' });

export const removeBookmark = (itemId) =>
  req(`/api/bookmarks/${itemId}`, { method: 'DELETE' });

// 이미지 업로드
export const uploadImages = async (files) => {
  const fd = new FormData();
  files.forEach(f => fd.append('images', f));
  const token = getToken();
  const res = await fetch(`${API_URL}/api/upload/images`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: fd,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '업로드 실패');
  return data.urls;
};