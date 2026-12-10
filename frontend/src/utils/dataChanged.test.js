import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import axios from 'axios';
import instance from './axiosInstance';
import { DATA_CHANGED } from '@/hooks/useDataChanged';

vi.mock('@/redux/store', () => ({ persistor: { pause: vi.fn(), purge: vi.fn() } }));

const ok = async (config) => ({ data: {}, status: 200, statusText: 'OK', headers: {}, config });

describe('saying that data changed', () => {
  const heard = vi.fn();
  beforeEach(() => window.addEventListener(DATA_CHANGED, heard));
  afterEach(() => { window.removeEventListener(DATA_CHANGED, heard); heard.mockReset(); });

  test.each(['post', 'put', 'patch', 'delete'])('after a successful %s', async (method) => {
    await instance.request({ method, url: '/sms/s1/approve', adapter: ok });
    expect(heard).toHaveBeenCalledTimes(1);
  });

  test('not after reading, bell housekeeping or sign in', async () => {
    await instance.get('/accounts', { adapter: ok });
    await instance.patch('/notifications/n1', {}, { adapter: ok });
    await instance.post('/users/login', {}, { adapter: ok });
    expect(heard).not.toHaveBeenCalled();
  });

  test('not when the request failed', async () => {
    const fail = async (config) => { throw new axios.AxiosError('no', 'ERR_BAD_REQUEST', config, {}, { status: 400, data: {}, config }); };
    await expect(instance.post('/accounts', {}, { adapter: fail })).rejects.toThrow();
    expect(heard).not.toHaveBeenCalled();
  });
});

describe('two requests for the same address', () => {
  const slow = (config) => new Promise((resolve, reject) => {
    config.cancelToken.promise.then(reject);
    setTimeout(() => resolve(ok(config)), 20);
  });
  const outcome = (request) => Promise.race([request.then(() => 'done'), new Promise((r) => setTimeout(() => r('stuck'), 200))]);

  test('both finish when they ask for the same thing', async () => {
    const first = instance.get('/accounts', { adapter: slow });
    const second = instance.get('/accounts', { adapter: slow });
    expect(await outcome(first)).toBe('done');
    expect(await outcome(second)).toBe('done');
  });

  test('a newer search still replaces the older one', async () => {
    const older = instance.get('/transactions', { params: { search: 'a' }, adapter: slow });
    const newer = instance.get('/transactions', { params: { search: 'ab' }, adapter: slow });
    expect(await outcome(newer)).toBe('done');
    expect(await outcome(older)).toBe('stuck');
  });
});
