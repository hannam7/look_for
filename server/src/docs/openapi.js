// 잃어버리지마 OpenAPI 3.0 명세 — /api-docs 에서 Swagger UI 로 확인
const auth = [{ bearerAuth: [] }];
const json = (schema) => ({ content: { 'application/json': { schema } } });
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const ok = (description, schema) => (schema ? { description, ...json(schema) } : { description });
const err = { description: '오류', ...json(ref('Error')) };
const idParam = (name, description) => ({ name, in: 'path', required: true, description, schema: { type: 'string', format: 'uuid' } });

const op = (tag, summary, { security, params, body, responses, description } = {}) => ({
  tags: [tag],
  summary,
  ...(description ? { description } : {}),
  ...(security ? { security } : {}),
  ...(params ? { parameters: params } : {}),
  ...(body ? { requestBody: { required: true, ...json(body) } } : {}),
  responses: { ...(responses || { 200: ok('성공') }), 400: err, 401: err },
});

module.exports = {
  openapi: '3.0.3',
  info: {
    title: '잃어버리지마 API',
    version: '2.0.0',
    description: '분실물 매칭 플랫폼 백엔드 API. 인증이 필요한 API는 우측 상단 Authorize 에 로그인 토큰을 입력하세요.',
  },
  servers: [{ url: '/', description: '현재 서버' }],
  tags: [
    { name: 'Auth', description: '휴대폰 인증 · 회원' },
    { name: 'Items', description: '습득물 게시물' },
    { name: 'LostReports', description: '분실 신고 · 자동 매칭' },
    { name: 'Chat', description: '1:1 채팅 (실시간은 Socket.io)' },
    { name: 'Bookmarks', description: '게시물 저장' },
    { name: 'Reports', description: '게시물 신고' },
    { name: 'Notifications', description: '알림' },
    { name: 'Points', description: '포인트 · 신뢰온도' },
    { name: 'Upload', description: '이미지 업로드' },
    { name: 'Stats', description: '통계' },
  ],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Error: { type: 'object', properties: { error: { type: 'string' } } },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' }, phone: { type: 'string' }, nickname: { type: 'string' },
          is_verified: { type: 'boolean' }, points: { type: 'integer' }, trust_temp: { type: 'number' },
          lat: { type: 'number' }, lng: { type: 'number' },
        },
      },
      ItemInput: {
        type: 'object',
        required: ['title', 'category', 'found_date', 'location_name'],
        properties: {
          title: { type: 'string', example: '검은색 반지갑' },
          description: { type: 'string', example: '카드 3장 들어있음' },
          category: { type: 'string', enum: ['지갑·카드', '전자기기', '가방·파우치', '열쇠', '의류·액세서리', '기타'] },
          found_date: { type: 'string', format: 'date', example: '2026-09-20' },
          location_name: { type: 'string', example: '강남역 2번 출구' },
          lat: { type: 'number', example: 37.4979 }, lng: { type: 'number', example: 127.0276 },
          storage_place: { type: 'string', example: '역 분실물센터' },
          images: { type: 'array', items: { type: 'string' }, maxItems: 5 },
          hashtags: { type: 'array', items: { type: 'string' }, example: ['#지갑', '#검은색'] },
        },
      },
      Item: {
        allOf: [ref('ItemInput'), {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' }, user_id: { type: 'string', format: 'uuid' },
            status: { type: 'string', enum: ['active', 'resolved', 'hidden', 'deleted'] },
            finder_nickname: { type: 'string' }, trust_temp: { type: 'number' },
            is_bookmarked: { type: 'boolean' }, distance_km: { type: 'number', nullable: true },
            created_at: { type: 'string', format: 'date-time' },
          },
        }],
      },
      LostReportInput: {
        type: 'object',
        required: ['title', 'category', 'lost_date', 'location_name'],
        properties: {
          title: { type: 'string', example: '검정 가죽 반지갑 잃어버렸어요' },
          description: { type: 'string' },
          category: { type: 'string', example: '지갑·카드' },
          lost_date: { type: 'string', format: 'date', example: '2026-09-19' },
          location_name: { type: 'string', example: '강남역' },
          lat: { type: 'number' }, lng: { type: 'number' },
          hashtags: { type: 'array', items: { type: 'string' } },
        },
      },
      MatchedItem: {
        allOf: [ref('Item'), {
          type: 'object',
          properties: {
            score: { type: 'integer', description: '0~100 매칭 점수' },
            score_detail: {
              type: 'object',
              properties: {
                category: { type: 'integer' }, hashtag: { type: 'integer' }, keyword: { type: 'integer' },
                date: { type: 'integer' }, location: { type: 'integer' }, distance_km: { type: 'number' },
              },
            },
          },
        }],
      },
      Message: {
        type: 'object',
        properties: {
          id: { type: 'string' }, room_id: { type: 'string' }, sender_id: { type: 'string' },
          sender_nickname: { type: 'string' }, content: { type: 'string' },
          type: { type: 'string', enum: ['text', 'system'] }, read_at: { type: 'string', nullable: true },
          created_at: { type: 'string' },
        },
      },
    },
  },
  paths: {
    '/api/auth/send-code': { post: op('Auth', '인증번호 발송', {
      description: 'Twilio 미설정 시 개발모드로 응답에 code 가 포함됩니다. (1분 5회 제한)',
      body: { type: 'object', required: ['phone'], properties: { phone: { type: 'string', example: '01012345678' } } },
    }) },
    '/api/auth/verify-code': { post: op('Auth', '인증번호 확인 · 로그인', {
      body: { type: 'object', required: ['phone', 'code'], properties: { phone: { type: 'string' }, code: { type: 'string', example: '123456' } } },
      responses: { 200: ok('로그인 성공', { type: 'object', properties: { token: { type: 'string' }, user: ref('User') } }) },
    }) },
    '/api/auth/me': { get: op('Auth', '내 정보', { security: auth, responses: { 200: ok('성공', ref('User')) } }) },
    '/api/auth/nickname': { put: op('Auth', '닉네임 설정', {
      security: auth, body: { type: 'object', properties: { nickname: { type: 'string', example: '성원' } } },
    }) },
    '/api/auth/location': { put: op('Auth', '내 위치 저장 (거리순 정렬용)', {
      security: auth, body: { type: 'object', properties: { lat: { type: 'number' }, lng: { type: 'number' } } },
    }) },

    '/api/items': {
      get: op('Items', '습득물 목록 · 검색', {
        params: [
          { name: 'q', in: 'query', schema: { type: 'string' }, description: '제목/설명/장소 검색' },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'hashtag', in: 'query', schema: { type: 'string' } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['latest', 'near'] }, description: 'near: 거리순' },
          { name: 'lat', in: 'query', schema: { type: 'number' } },
          { name: 'lng', in: 'query', schema: { type: 'number' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 16 } },
        ],
        responses: { 200: ok('성공', { type: 'object', properties: { items: { type: 'array', items: ref('Item') }, total: { type: 'integer' }, page: { type: 'integer' } } }) },
      }),
      post: op('Items', '습득물 등록 (+100P, 자동 매칭)', { security: auth, body: ref('ItemInput'), responses: { 201: ok('등록됨', ref('Item')) } }),
    },
    '/api/items/hashtags': { get: op('Items', '인기 해시태그') },
    '/api/items/user/mine': { get: op('Items', '내 게시물', { security: auth }) },
    '/api/items/{id}': {
      get: op('Items', '습득물 상세', { params: [idParam('id')], responses: { 200: ok('성공', ref('Item')), 404: err } }),
      put: op('Items', '습득물 수정 (작성자)', { security: auth, params: [idParam('id')], body: ref('ItemInput'), responses: { 200: ok('수정됨', ref('Item')), 403: err } }),
      delete: op('Items', '습득물 삭제 (작성자)', { security: auth, params: [idParam('id')], responses: { 200: ok('삭제됨'), 403: err } }),
    },

    '/api/lost-reports': { post: op('LostReports', '분실 신고 등록 → 즉시 매칭', {
      security: auth, body: ref('LostReportInput'),
      description: '카테고리(30)·해시태그(20)·키워드(20)·날짜(15)·위치(15) 점수 합산, 색상 불일치 -50, 총점 50점 이상 + 내용 유사도(해시태그+키워드) 8점 이상 매칭',
      responses: { 201: ok('등록 + 매칭 결과', { type: 'object', properties: { matches: { type: 'array', items: ref('MatchedItem') } } }) },
    }) },
    '/api/lost-reports/mine': { get: op('LostReports', '내 분실 신고 목록', { security: auth }) },
    '/api/lost-reports/{id}/matches': { get: op('LostReports', '매칭 결과 조회', {
      security: auth, params: [idParam('id')],
      responses: { 200: ok('성공', { type: 'object', properties: { matches: { type: 'array', items: ref('MatchedItem') } } }) },
    }) },
    '/api/lost-reports/{id}/close': { put: op('LostReports', '분실 신고 종료', { security: auth, params: [idParam('id')] }) },

    '/api/chat/rooms': {
      get: op('Chat', '채팅방 목록', { security: auth }),
      post: op('Chat', '채팅방 생성', { security: auth, body: { type: 'object', properties: { item_id: { type: 'string', format: 'uuid' } } } }),
    },
    '/api/chat/unread-count': { get: op('Chat', '안 읽은 메시지 수', { security: auth }) },
    '/api/chat/rooms/{roomId}/messages': {
      get: op('Chat', '메시지 조회 (+읽음 처리)', { security: auth, params: [idParam('roomId')], responses: { 200: ok('성공', { type: 'array', items: ref('Message') }), 403: err } }),
      post: op('Chat', '메시지 전송 (스팸 필터, 실시간 전송)', {
        security: auth, params: [idParam('roomId')],
        body: { type: 'object', properties: { content: { type: 'string', maxLength: 200 } } },
        responses: { 201: ok('전송됨', ref('Message')), 403: err },
      }),
    },
    '/api/chat/rooms/{roomId}/resolve': { post: op('Chat', '수령 확인 · 해결 완료 (분실자만, 습득자 +200P)', { security: auth, params: [idParam('roomId')], responses: { 200: ok('해결'), 403: err, 409: err } }) },

    '/api/bookmarks': { get: op('Bookmarks', '저장한 게시물', { security: auth }) },
    '/api/bookmarks/{itemId}': {
      post: op('Bookmarks', '게시물 저장', { security: auth, params: [idParam('itemId')], responses: { 201: ok('저장됨'), 409: err } }),
      delete: op('Bookmarks', '저장 취소', { security: auth, params: [idParam('itemId')] }),
    },

    '/api/reports': { post: op('Reports', '게시물 신고 (3회 누적 시 숨김)', {
      security: auth,
      body: { type: 'object', properties: { item_id: { type: 'string' }, reason: { type: 'string', example: '허위 게시물' }, description: { type: 'string' } } },
      responses: { 201: ok('접수'), 409: err },
    }) },
    '/api/reports/reasons': { get: op('Reports', '신고 사유 목록') },

    '/api/notifications': { get: op('Notifications', '알림 목록 + 안 읽은 수', { security: auth }) },
    '/api/notifications/read-all': { put: op('Notifications', '모두 읽음', { security: auth }) },
    '/api/notifications/{id}/read': { put: op('Notifications', '읽음 처리', { security: auth, params: [idParam('id')] }) },

    '/api/points': { get: op('Points', '내 포인트 · 온도 · 내역', { security: auth }) },
    '/api/points/shop': { get: op('Points', '포인트 사용처 목록') },
    '/api/points/use': { post: op('Points', '포인트 사용 (상단 노출 300P: 7일간 목록 맨 위 · 신뢰 인증 뱃지 500P)', { security: auth, body: { type: 'object', required: ['name'], properties: { name: { type: 'string', enum: ['게시물 상단 노출', '신뢰 인증 뱃지'], example: '게시물 상단 노출' }, item_id: { type: 'string', format: 'uuid', description: '상단 노출할 내 게시물 (상단 노출일 때 필수)' } } } }) },

    '/api/upload/images': { post: {
      tags: ['Upload'], summary: '이미지 업로드 (최대 5장, 5MB)', security: auth,
      requestBody: { content: { 'multipart/form-data': { schema: { type: 'object', properties: { images: { type: 'array', items: { type: 'string', format: 'binary' } } } } } } },
      responses: { 200: ok('업로드 URL', { type: 'object', properties: { urls: { type: 'array', items: { type: 'string' } } } }), 400: err, 401: err },
    } },

    '/api/stats': { get: op('Stats', '메인 통계 (등록 수, 해결률 등)') },
    '/health': { get: { tags: ['Stats'], summary: '헬스 체크', responses: { 200: ok('정상') } } },
  },
};
