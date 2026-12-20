import { ApiRequest, AuthConfig, KeyValueRow, ProxyMode } from '../types/api';

export const STORAGE_KEYS = {
  requests: 'sk_requests',
  history: 'sk_history',
  settings: 'sk_settings',
  draft: 'sk_draft',
} as const;

export const PROXY_OPTIONS: { value: ProxyMode; label: string; note: string }[] = [
  { value: 'none', label: 'Direct', note: 'No proxy' },
  { value: 'corsproxy', label: 'corsproxy.io', note: 'Public relay' },
  { value: 'allorigins', label: 'allorigins.win', note: 'Best for GET' },
  { value: 'codetabs', label: 'codetabs.com', note: 'Public relay' },
];

export const HTTP_METHODS = [
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
] as const;

export const SOAP_11_ENVELOPE = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <OperationName xmlns="urn:example">
      <Param>value</Param>
    </OperationName>
  </soap:Body>
</soap:Envelope>`;

export const SOAP_12_ENVELOPE = `<?xml version="1.0" encoding="utf-8"?>
<soap12:Envelope xmlns:soap12="http://www.w3.org/2003/05/soap-envelope">
  <soap12:Body>
    <OperationName xmlns="urn:example">
      <Param>value</Param>
    </OperationName>
  </soap12:Body>
</soap12:Envelope>`;

export const WS_SECURITY_HEADER = `  <soap:Header>
    <wsse:Security xmlns:wsse="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd">
      <wsse:UsernameToken>
        <wsse:Username>username</wsse:Username>
        <wsse:Password Type="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-username-token-profile-1.0#PasswordText">password</wsse:Password>
      </wsse:UsernameToken>
    </wsse:Security>
  </soap:Header>`;

export function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createKvRow(key = '', value = '', enabled = true): KeyValueRow {
  return { id: uid(), key, value, enabled };
}

export function defaultAuth(): AuthConfig {
  return {
    type: 'none',
    token: '',
    username: '',
    password: '',
    apiKeyName: 'X-API-Key',
    apiKeyValue: '',
    apiKeyIn: 'header',
  };
}

export function createRestRequest(collection = 'REST Samples'): ApiRequest {
  return {
    id: uid(),
    name: 'Untitled Request',
    collection,
    protocol: 'rest',
    method: 'GET',
    url: '',
    params: [createKvRow()],
    headers: [createKvRow()],
    bodyType: 'none',
    body: '',
    form: [createKvRow()],
    auth: defaultAuth(),
  };
}

export function createSoapRequest(collection = 'SOAP Services'): ApiRequest {
  return {
    id: uid(),
    name: 'Untitled SOAP Call',
    collection,
    protocol: 'soap',
    method: 'POST',
    url: '',
    params: [],
    headers: [
      createKvRow('Content-Type', 'text/xml; charset=utf-8', true),
      createKvRow('SOAPAction', '"urn:OperationName"', true),
    ],
    bodyType: 'xml',
    body: SOAP_11_ENVELOPE,
    form: [createKvRow()],
    auth: defaultAuth(),
  };
}

export function normalizeRequest(raw: Partial<ApiRequest>): ApiRequest {
  const isSoap =
    raw.protocol === 'soap' ||
    raw.bodyType === 'xml' ||
    (raw.headers || []).some((h) => h.key.toLowerCase() === 'soapaction');

  const normalizeRows = (rows?: Partial<KeyValueRow>[]): KeyValueRow[] => {
    if (!rows || rows.length === 0) return [createKvRow()];
    return rows.map((r) => ({
      id: r.id || uid(),
      key: r.key ?? '',
      value: r.value ?? '',
      enabled: r.enabled !== false,
    }));
  };

  return {
    id: raw.id || uid(),
    name: raw.name || 'Untitled Request',
    collection: raw.collection || (isSoap ? 'SOAP Services' : 'REST Samples'),
    protocol: raw.protocol || (isSoap ? 'soap' : 'rest'),
    method: raw.method || (isSoap ? 'POST' : 'GET'),
    url: raw.url || '',
    params: raw.params && raw.params.length ? normalizeRows(raw.params) : [createKvRow()],
    headers: normalizeRows(raw.headers),
    bodyType: raw.bodyType || 'none',
    body: raw.body ?? '',
    form: normalizeRows(raw.form),
    auth: {
      ...defaultAuth(),
      ...(raw.auth || {}),
    },
  };
}

export function createDefaultRequests(): ApiRequest[] {
  return [
    {
      ...createRestRequest('REST Samples'),
      name: 'Get post by ID',
      method: 'GET',
      url: 'https://jsonplaceholder.typicode.com/posts/1',
    },
    {
      ...createRestRequest('REST Samples'),
      name: 'Create post',
      method: 'POST',
      url: 'https://jsonplaceholder.typicode.com/posts',
      bodyType: 'json',
      headers: [createKvRow('Accept', 'application/json', true)],
      body: JSON.stringify(
        {
          title: 'SoapKit sample payload',
          body: 'Minimalist REST & SOAP testing',
          userId: 1,
        },
        null,
        2
      ),
    },
    {
      ...createSoapRequest('SOAP Services'),
      name: 'Fahrenheit to Celsius',
      url: 'https://www.w3schools.com/xml/tempconvert.asmx',
      headers: [
        createKvRow('Content-Type', 'text/xml; charset=utf-8', true),
        createKvRow(
          'SOAPAction',
          '"https://www.w3schools.com/xml/FahrenheitToCelsius"',
          true
        ),
      ],
      body: `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <FahrenheitToCelsius xmlns="https://www.w3schools.com/xml/">
      <Fahrenheit>98.6</Fahrenheit>
    </FahrenheitToCelsius>
  </soap:Body>
</soap:Envelope>`,
    },
    {
      ...createSoapRequest('SOAP Services'),
      name: 'Number to words',
      url: 'https://www.dataaccess.com/webservicesserver/NumberConversion.wso',
      headers: [
        createKvRow('Content-Type', 'text/xml; charset=utf-8', true),
        createKvRow('SOAPAction', '""', true),
      ],
      body: `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <NumberToWords xmlns="http://www.dataaccess.com/webservicesserver/">
      <ubiNum>420</ubiNum>
    </NumberToWords>
  </soap:Body>
</soap:Envelope>`,
    },
  ];
}

export function cloneRequest<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

export function loadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}
