interface S3Config {
  endpoint: string
  accessKeyId: string
  secretAccessKey: string
  bucket: string
}

async function hmacSha256(key: CryptoKey, data: string): Promise<ArrayBuffer> {
  return crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data))
}

async function getKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
}

async function deriveKey(secretAccessKey: string, shortDate: string, region: string): Promise<CryptoKey> {
  const kDate = await hmacSha256(await getKey(`AWS4${secretAccessKey}`), shortDate)
  const kDateKey = await crypto.subtle.importKey('raw', kDate, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const kRegion = await hmacSha256(kDateKey, region)
  const kRegionKey = await crypto.subtle.importKey('raw', kRegion, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const kService = await hmacSha256(kRegionKey, 's3')
  const kServiceKey = await crypto.subtle.importKey('raw', kService, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const kSigning = await hmacSha256(kServiceKey, 'aws4_request')
  return crypto.subtle.importKey('raw', kSigning, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
}

function sha256Hex(data: ArrayBuffer): string {
  return Array.from(new Uint8Array(data))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function toAmzDate(date: Date): string {
  return date.toISOString().replace(/[:\-]|\.\d{3}/g, '').slice(0, 15)
}

function toShortDate(date: Date): string {
  return toAmzDate(date).slice(0, 8)
}

async function signRequest(
  method: string,
  bucket: string,
  key: string,
  _host: string,
  headers: Record<string, string>,
  body: ArrayBuffer,
  config: S3Config
): Promise<string> {
  const now = new Date()
  const amzDate = toAmzDate(now)
  const shortDate = toShortDate(now)
  const region = 'auto'

  const payloadHash = sha256Hex(
    await crypto.subtle.digest('SHA-256', body)
  )

  headers['x-amz-date'] = amzDate
  headers['x-amz-content-sha256'] = payloadHash

  const signedHeaders = Object.keys(headers).sort().join(';')

  const canonicalRequest = [
    method,
    `/${bucket}/${key}`,
    '',
    Object.keys(headers)
      .sort()
      .map((k) => `${k}:${headers[k]}`)
      .join('\n'),
    '',
    signedHeaders,
    payloadHash,
  ].join('\n')

  const credentialScope = `${shortDate}/${region}/s3/aws4_request`
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(
      await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(canonicalRequest)
      )
    ),
  ].join('\n')

  const signingKey = await deriveKey(config.secretAccessKey, shortDate, region)
  const signature = sha256Hex(
    await hmacSha256(signingKey, stringToSign)
  )

  return `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
}

function toArrayBuffer(buf: Uint8Array): ArrayBuffer {
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer
}

export async function s3Put(
  config: S3Config,
  key: string,
  body: Uint8Array,
  contentType: string
): Promise<void> {
  const { endpoint, bucket } = config
  const url = new URL(`/${bucket}/${key}`, endpoint)

  const headers: Record<string, string> = {
    host: url.host,
    'content-type': contentType,
    'cache-control': 'public, max-age=31536000, immutable',
  }

  const auth = await signRequest('PUT', bucket, key, url.host, headers, toArrayBuffer(body), config)

  const res = await fetch(url.toString(), {
    method: 'PUT',
    headers: {
      ...headers,
      authorization: auth,
    },
    body,
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`S3 upload failed (${res.status}): ${text}`)
  }
}

export async function s3Delete(
  config: S3Config,
  key: string
): Promise<void> {
  const { endpoint, bucket } = config
  const url = new URL(`/${bucket}/${key}`, endpoint)

  const headers: Record<string, string> = {
    host: url.host,
  }

  const emptyBody = new ArrayBuffer(0)
  const auth = await signRequest('DELETE', bucket, key, url.host, headers, emptyBody, config)

  const res = await fetch(url.toString(), {
    method: 'DELETE',
    headers: {
      ...headers,
      authorization: auth,
    },
  })

  if (!res.ok && res.status !== 404) {
    throw new Error(`S3 delete failed (${res.status})`)
  }
}
