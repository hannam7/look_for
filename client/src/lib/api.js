export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

// 토큰 · 사용자 관리
export const getToken = () => localStorage.getItem('token');
export const setToken = (t) => localStorage.setItem('token', t);
export const removeToken = () => localStorage.removeItem('token');
export const getUser = () => {
  try { return JSON.parse(localStorage.getItem('user') || 'null'); } catch { return null; }
};
export const setUser = (u) => localStorage.setItem('user', JSON.stringify(u));
export const removeUser = () => localStorage.removeItem('user');

// 토큰 만료 등 401 발생 시 앱에 알림
let onUnauthorized = null;
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

// 공통 fetch
const req = async (path, options = {}) => {
  const token = getToken();
  const isForm = options.body instanceof FormData;
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(isForm ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token && onUnauthorized) onUnauthorized();
  if (!res.ok) throw new Error(data.error || '오류가 발생했습니다.');
  return data;
};
const post = (path, body) => req(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined });
const put = (path, body) => req(path, { method: 'PUT', body: body ? JSON.stringify(body) : undefined });
const del = (path) => req(path, { method: 'DELETE' });

// 인증
export const sendCode = (phone) => post('/api/auth/send-code', { phone });
export const verifyCode = (phone, code) => post('/api/auth/verify-code', { phone, code });
export const fetchMe = () => req('/api/auth/me');
export const updateNickname = (nickname) => put('/api/auth/nickname', { nickname });
export const updateLocation = (lat, lng) => put('/api/auth/location', { lat, lng });

// 습득물
export const fetchItems = (params = {}) => {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();
  return req(`/api/items${qs ? '?' + qs : ''}`);
};
export const fetchItem = (id) => req(`/api/items/${id}`);
export const createItem = (data) => post('/api/items', data);
export const updateItem = (id, data) => put(`/api/items/${id}`, data);
export const deleteItem = (id) => del(`/api/items/${id}`);
export const fetchMyItems = () => req('/api/items/user/mine');
export const fetchHashtags = () => req('/api/items/hashtags');

// 분실 신고 · 매칭
export const createLostReport = (data) => post('/api/lost-reports', data);
export const fetchMyLostReports = () => req('/api/lost-reports/mine');
export const fetchLostMatches = (id) => req(`/api/lost-reports/${id}/matches`);
export const closeLostReport = (id) => put(`/api/lost-reports/${id}/close`);

// 채팅
export const fetchRooms = () => req('/api/chat/rooms');
export const fetchUnreadChats = () => req('/api/chat/unread-count');
export const createRoom = (item_id) => post('/api/chat/rooms', { item_id });
export const fetchMessages = (roomId) => req(`/api/chat/rooms/${roomId}/messages`);
export const sendMessage = (roomId, content) => post(`/api/chat/rooms/${roomId}/messages`, { content });
export const resolveRoom = (roomId) => post(`/api/chat/rooms/${roomId}/resolve`);

// 북마크
export const fetchBookmarks = () => req('/api/bookmarks');
export const addBookmark = (itemId) => post(`/api/bookmarks/${itemId}`);
export const removeBookmark = (itemId) => del(`/api/bookmarks/${itemId}`);

// 신고
export const fetchReportReasons = () => req('/api/reports/reasons');
export const reportItem = (item_id, reason, description) => post('/api/reports', { item_id, reason, description });

// 알림
export const fetchNotifications = () => req('/api/notifications');
export const readAllNotifications = () => put('/api/notifications/read-all');
export const readNotification = (id) => put(`/api/notifications/${id}/read`);

// 포인트 · 통계
export const fetchPoints = () => req('/api/points');
export const usePoints = (name, item_id) => post('/api/points/use', item_id ? { name, item_id } : { name });
export const fetchStats = () => req('/api/stats');

// 이미지 업로드
export const uploadImages = async (files) => {
  const fd = new FormData();
  files.forEach((f) => fd.append('images', f));
  const data = await req('/api/upload/images', { method: 'POST', body: fd });
  return data.urls;
};

// 브라우저 현재 위치
export const getCurrentPosition = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('이 브라우저는 위치 서비스를 지원하지 않습니다.'));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => reject(new Error(err.code === 1 ? '위치 접근 권한을 허용해주세요.' : '위치를 가져올 수 없습니다.')),
      { timeout: 10000, maximumAge: 60000 }
    );
  });
