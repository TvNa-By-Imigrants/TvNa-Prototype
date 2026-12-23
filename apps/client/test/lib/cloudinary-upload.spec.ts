import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, ApiRequestError } from '@/lib/api';
import { uploadImage, type UploadedImage } from '@/lib/cloudinary-upload';

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, apiRequest: vi.fn() };
});

const mockedApiRequest = vi.mocked(apiRequest);
const fetchMock = vi.fn();

const signature = {
  uploadUrl: 'https://api.cloudinary.com/v1_1/demo/image/upload',
  cloudName: 'demo',
  apiKey: 'public-key',
  params: {
    public_id: 'tvna/uploads/post/owner/id',
    timestamp: '1700000000',
    allowed_formats: 'jpg,jpeg,png,webp',
    overwrite: 'false',
    signature: 'signed',
  },
  publicId: 'tvna/uploads/post/owner/id',
  uploadReceipt: 'receipt.token',
};

const verified = {
  status: 'verified' as const,
  secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/tvna/uploads/post/owner/id.png',
};

const image = (type = 'image/png', name = 'photo.png') =>
  new File(['bytes'], name, { type });

beforeEach(() => {
  mockedApiRequest.mockReset();
  fetchMock.mockReset().mockResolvedValue({ ok: true });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('uploadImage', () => {
  it('requests a signature, uploads directly with approved params, then verifies', async () => {
    mockedApiRequest
      .mockResolvedValueOnce(signature)
      .mockResolvedValueOnce(verified);

    const file = image();
    const result = await uploadImage(file, 'post');

    expect(result).toEqual({
      secureUrl: verified.secureUrl,
      uploadReceipt: 'receipt.token',
    });
    expect(mockedApiRequest).toHaveBeenNthCalledWith(
      1,
      '/api/v1/uploads/signature',
      expect.objectContaining({ method: 'POST', body: { purpose: 'post' } }),
    );
    expect(mockedApiRequest).toHaveBeenNthCalledWith(
      2,
      '/api/v1/uploads/verify',
      expect.objectContaining({
        method: 'POST',
        body: { uploadReceipt: 'receipt.token' },
      }),
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(signature.uploadUrl);
    expect(init.method).toBe('POST');
    const form = init.body as FormData;
    expect(form.get('file')).toBeInstanceOf(File);
    expect(form.get('api_key')).toBe('public-key');
    expect(form.get('public_id')).toBe(signature.params.public_id);
    expect(form.get('timestamp')).toBe(signature.params.timestamp);
    expect(form.get('allowed_formats')).toBe('jpg,jpeg,png,webp');
    expect(form.get('overwrite')).toBe('false');
    expect(form.get('signature')).toBe('signed');
    expect([...form.keys()]).not.toContain('api_secret');
    expect(JSON.stringify([...form.entries()])).not.toContain('secret');
  });

  it('rejects GIF and other unsupported formats before touching the network', async () => {
    await expect(uploadImage(image('image/gif', 'anim.gif'), 'post')).rejects.toMatchObject({
      code: 'UPLOAD_INVALID_FORMAT',
    });
    expect(mockedApiRequest).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps the receipt for retry when the Cloudinary upload fails', async () => {
    mockedApiRequest.mockResolvedValueOnce(signature);
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });

    await expect(uploadImage(image(), 'post')).rejects.toMatchObject({
      uploadReceipt: 'receipt.token',
    });
    expect(mockedApiRequest).toHaveBeenCalledTimes(1);
  });

  it('throws with the receipt when verification is not ready', async () => {
    mockedApiRequest
      .mockResolvedValueOnce(signature)
      .mockResolvedValueOnce({ status: 'not_ready' });

    await expect(uploadImage(image(), 'post')).rejects.toMatchObject({
      uploadReceipt: 'receipt.token',
    });
  });

  it('verifies an existing receipt before requesting a new upload intent', async () => {
    mockedApiRequest.mockResolvedValueOnce(verified);

    const result = await uploadImage(image(), 'post', {
      existingReceipt: 'old.receipt',
    });

    expect(result).toEqual({
      secureUrl: verified.secureUrl,
      uploadReceipt: 'old.receipt',
    });
    expect(mockedApiRequest).toHaveBeenCalledTimes(1);
    expect(mockedApiRequest).toHaveBeenCalledWith(
      '/api/v1/uploads/verify',
      expect.objectContaining({ body: { uploadReceipt: 'old.receipt' } }),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('falls back to a new intent when the existing receipt is not ready', async () => {
    mockedApiRequest
      .mockResolvedValueOnce({ status: 'not_ready' })
      .mockResolvedValueOnce(signature)
      .mockResolvedValueOnce(verified);

    const result = await uploadImage(image(), 'post', {
      existingReceipt: 'old.receipt',
    });

    expect(result.secureUrl).toBe(verified.secureUrl);
    expect(mockedApiRequest).toHaveBeenCalledTimes(3);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('falls back to a new intent when the existing receipt was rejected', async () => {
    mockedApiRequest
      .mockRejectedValueOnce(new ApiRequestError('bad', 'UPLOAD_RECEIPT_INVALID', 400))
      .mockResolvedValueOnce(signature)
      .mockResolvedValueOnce(verified);

    const result: UploadedImage = await uploadImage(image(), 'post', {
      existingReceipt: 'expired.receipt',
    });

    expect(result.secureUrl).toBe(verified.secureUrl);
    expect(mockedApiRequest).toHaveBeenCalledTimes(3);
  });

  it('propagates abort instead of wrapping it as an upload failure', async () => {
    mockedApiRequest.mockResolvedValueOnce(signature);
    fetchMock.mockRejectedValueOnce(Object.assign(new Error('aborted'), { name: 'AbortError' }));

    await expect(uploadImage(image(), 'post')).rejects.toMatchObject({ name: 'AbortError' });
  });
});
