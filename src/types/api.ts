export type HttpMethod =
  | 'GET'
  | 'POST'
  | 'PUT'
  | 'PATCH'
  | 'DELETE'
  | 'HEAD'
  | 'OPTIONS';

export type BodyType =
  | 'none'
  | 'json'
  | 'xml'
  | 'text'
  | 'urlencoded'
  | 'formdata';

export type AuthType = 'none' | 'bearer' | 'basic' | 'apikey';

export type RequestProtocol = 'rest' | 'soap';

export type ProxyMode = 'none' | 'corsproxy' | 'allorigins' | 'codetabs';

export type ThemeMode = 'dark' | 'light';

export type EditorTab = 'params' | 'headers' | 'body' | 'auth';

export type ResponseView = 'pretty' | 'raw' | 'headers';

export interface KeyValueRow {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

export interface AuthConfig {
  type: AuthType;
  token: string;
  username: string;
  password: string;
  apiKeyName: string;
  apiKeyValue: string;
  apiKeyIn: 'header' | 'query';
}

export interface ApiRequest {
  id: string;
  name: string;
  collection: string;
  protocol: RequestProtocol;
  method: HttpMethod;
  url: string;
  params: KeyValueRow[];
  headers: KeyValueRow[];
  bodyType: BodyType;
  body: string;
  form: KeyValueRow[];
  auth: AuthConfig;
}

export interface ResponseData {
  status: number;
  statusText: string;
  time: number;
  sizeBytes: number;
  size: string;
  headers: [string, string][];
  text: string;
  contentType: string;
  isCorsError?: boolean;
  isTimeout?: boolean;
}

export interface HistoryEntry {
  id: string;
  method: HttpMethod;
  protocol: RequestProtocol;
  url: string;
  name: string;
  status: number;
  time: number;
  at: number;
  snapshot: ApiRequest;
}

export interface AppSettings {
  proxy: ProxyMode;
  theme: ThemeMode;
  splitRatio: number;
  sidebarOpen: boolean;
}

export interface ToastMessage {
  id: string;
  message: string;
  kind: 'info' | 'success' | 'warning' | 'error';
}
