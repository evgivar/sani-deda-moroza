exports.handler = async (event) => {
  // 1. Парсим JSON из тела запроса
  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch (e) {
    return json(400, { status: 'error', message: 'Invalid JSON' });
  }

  const { lat, lng, radius } = body;

  // 2. Валидация (раздельная)
  if (!lat || !lng || !radius) {
    return json(400, { status: 'error', message: 'Missing params: lat, lng, radius' });
  }

  const latNum = Number(lat);
  const lngNum = Number(lng);
  const radiusNum = Number(radius);

  if (isNaN(latNum) || isNaN(lngNum) || isNaN(radiusNum)) {
    return json(400, { status: 'error', message: 'Params must be numbers' });
  }

  if (latNum < -90 || latNum > 90) {
    return json(400, { status: 'error', message: 'Latitude out of range' });
  }
  if (lngNum < -180 || lngNum > 180) {
    return json(400, { status: 'error', message: 'Longitude out of range' });
  }
  if (radiusNum < 100 || radiusNum > 5000) {
    return json(400, { status: 'error', message: 'Radius out of range' });
  }

  // 3. Ссылка на GAS
  const gasUrl = `https://script.google.com/macros/s/AKfycbwk0z7ZW8vJPMKB5PP2FkRJJJEh9voxOzdmu1A5WGE5EJejrbn3ek5EWl4IEChHNqJb/exec?lat=${latNum}&lng=${lngNum}&radius=${radiusNum}`;

  try {
    const res = await fetch(gasUrl, { method: 'GET' });
    const text = await res.text();

    // Логи (живут 24 часа на Free-плане — помогают при отладке «сейчас»)
    console.log('GAS status:', res.status, '| body:', text.slice(0, 300));

    // Успех
    if (res.status === 200 && text.trim() === 'OK') {
      return json(200, { status: 'saved' });
    }

    // Диагностика: что именно вернул Google
    let message;
    if (text.trim().startsWith('<')) {
      message = 'GAS вернул HTML вместо "OK". Проверьте: развёртывание = "Anyone, even anonymous"';
    } else if (text.trim() === '') {
      message = 'GAS вернул пустой ответ. Проверьте URL развёртывания';
    } else {
      message = `GAS ответил: ${text.slice(0, 300)}`;
    }

    return json(res.status || 502, { status: 'error', message });

  } catch (e) {
    console.error('GAS request failed:', e);
    return json(502, {
      status: 'error',
      message: `Не удалось связаться с GAS: ${e.message || 'network error'}`
    });
  }
};

// Хелпер: единообразный JSON-ответ
function json(statusCode, payload) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  };
}