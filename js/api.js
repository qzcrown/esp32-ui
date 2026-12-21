export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/**
 * Client for the ESP32 HTTP API. Only the documented endpoints are used.
 */
export function createLiveApi(base = '/api') {
  const root = String(base).replace(/\/+$/, '');

  async function request(method, path, body, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeout || 8000);
    const init = { method, signal: controller.signal, cache: 'no-store', headers: {} };
    if (body !== undefined) {
      if (options.raw) {
        init.body = body;
        init.headers['Content-Type'] = 'application/octet-stream';
      } else {
        init.body = JSON.stringify(body);
        init.headers['Content-Type'] = 'application/json';
      }
    }
    let res;
    try {
      res = await fetch(root + path, init);
    } catch (err) {
      const msg = err && err.name === 'AbortError'
        ? '请求超时：设备无响应（可能正在重启或 WiFi 不稳定）'
        : '无法连接设备，请检查网络';
      throw new ApiError(msg, 0);
    } finally {
      clearTimeout(timer);
    }
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (err) {
      throw new ApiError(res.ok ? '设备响应格式异常' : `HTTP ${res.status}`, res.status);
    }
    if (!res.ok || (data && data.ok === false)) {
      throw new ApiError((data && data.error) || `HTTP ${res.status}`, res.status || 400);
    }
    return data;
  }

  return {
    base: root,
    mode: 'live',
    async getStatus() {
      const data = await request('GET', '/status');
      if (!data || data.device_id === undefined) throw new ApiError('设备状态数据无效', 500);
      return data;
    },
    async getConfig() {
      const data = await request('GET', '/config');
      if (!data || typeof data !== 'object') throw new ApiError('设备配置数据无效', 500);
      return data;
    },
    async gpio(name, payload = {}) {
      const data = await request('POST', '/gpio', { name, ...payload });
      return data.result || {};
    },
    async setConfig(values) {
      const data = await request('POST', '/config', { action: 'set', values });
      return data.result || {};
    },
    async provision(ssid, password) {
      const data = await request('POST', '/provision', { ssid, password });
      return data.result || {};
    },
    async reboot() {
      const data = await request('POST', '/reboot', {});
      return data.result || {};
    },
    async updateBegin(payload) {
      const data = await request('POST', '/update/begin', payload);
      return data.result || {};
    },
    async updateChunk(offset, bytes) {
      const data = await request('POST', `/update/chunk?offset=${offset}`, bytes, { raw: true });
      return data.result || {};
    },
    async updateCommit() {
      const data = await request('POST', '/update/commit', {});
      return data.result || {};
    },
  };
}
