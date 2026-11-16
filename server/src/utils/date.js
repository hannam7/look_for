// 날짜가 미래가 아닌지 확인 (시간대 차이를 감안해 하루 여유)
const isNotFuture = (value) => {
  const d = new Date(value);
  if (isNaN(d)) return false;
  return d.getTime() <= Date.now() + 24 * 60 * 60 * 1000;
};

module.exports = { isNotFuture };
