import axios from 'axios';
import config from '../../../../utils/config';
import { DeviceLifecycleLookupInput } from '../validators/deviceLifecycleValidators';
import { createError } from '../../../../utils/createError';

const deviceServiceBaseUrl = config.integrations.deviceService?.baseUrl?.replace(/\/+$/, '');

const deviceServiceClient = axios.create({
  baseURL: deviceServiceBaseUrl,
  timeout: 15000,
});

const getAuthHeaders = () => {
  const headers: Record<string, string> = {};
  const serviceToken = config.integrations.deviceService?.token;

  // Prefer support key if provided (to match support-api bypass), otherwise use token.
  const apiKey = serviceToken;
  if (apiKey) {
    headers['x-api-key'] = apiKey;
  }
  if (serviceToken) {
    headers['Authorization'] = `Bearer ${serviceToken}`;
  }

  return Object.keys(headers).length ? headers : undefined;
};

export const fetchDeviceLifecycle = async (input: DeviceLifecycleLookupInput) => {
  if (!deviceServiceBaseUrl) {
    throw createError('DEVICE_SERVICE_UNAVAILABLE', 'DEVICE_API_BASE_URL is not configured.');
  }

  const { serialNo, fromDate, toDate, page, limit } = input;

  const params: Record<string, any> = {};
  if (fromDate) params.fromDate = fromDate;
  if (toDate) params.toDate = toDate;
  if (page) params.page = page;
  if (limit) params.limit = limit;

  const url = `inventories/by-serial/${encodeURIComponent(serialNo)}/lifecycle`;

  try {
    const { data } = await deviceServiceClient.get(url, {
      params,
      headers: getAuthHeaders(),
    });

    return data?.data ?? data;
  } catch (err: any) {
    const status = err?.response?.status;
    const message =
      err?.response?.data?.message ||
      err?.response?.data?.error ||
      err?.message ||
      'Failed to fetch lifecycle.';

    if (!status) {
      throw createError('DEVICE_SERVICE_UNAVAILABLE', message);
    }
    if (status === 404) {
      throw createError('NOT_FOUND', 'Device not found for given serial number.');
    }
    if (status === 400) {
      throw createError('INVALID_INPUT', message);
    }
    if (status === 401 || status === 403) {
      throw createError('UNAUTHORIZED', 'Unauthorized to fetch device lifecycle.');
    }
    throw createError('DEVICE_SERVICE_ERROR', message);
  }
};
