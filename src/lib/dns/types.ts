export type DnsCategory = "gaming" | "streaming" | "general" | "privacy";

export type DnsProfile = {
  id: string;
  name: string;
  primaryDns: string;
  secondaryDns: string;
  dotHost: string;
  category: DnsCategory;
  games: string;
  region: string;
  priority: number;
  enabled: boolean;
  notes: string;
  expectedPingMs: number | null;
  updatedAt: string;
};

export type DnsInput = {
  id?: string;
  name: string;
  primaryDns: string;
  secondaryDns: string;
  dotHost: string;
  category: string;
  games: string;
  region: string;
  priority: number;
  enabled: boolean;
  notes: string;
  expectedPingMs: number | null;
};

export type AppUserRow = {
  id: string;
  username: string;
  displayName: string;
  status: "active" | "suspended";
  plan: "free" | "pro";
  selectedDnsId: string | null;
  selectedDnsName: string;
  notes: string;
  deviceName: string;
  appVersion: string;
  lastPingMs: number | null;
  lastGame: string;
  lastSeenAt: string | null;
  createdAt: string;
};

export type UserInput = {
  id?: string;
  username: string;
  displayName: string;
  password: string;
  status: string;
  plan: string;
  selectedDnsId: string | null;
  notes: string;
};

export type Settings = {
  id: string;
  name: string;
  installCode: string;
  announcement: string;
  maintenance: boolean;
  minAppVersion: string;
  defaultDnsId: string | null;
};

export type SettingsInput = {
  name: string;
  announcement: string;
  maintenance: boolean;
  minAppVersion: string;
  defaultDnsId: string | null;
};

export type HeartbeatRow = {
  id: string;
  username: string;
  dnsName: string;
  pingMs: number | null;
  game: string;
  network: string;
  createdAt: string;
};

export type DayPoint = {
  day: string;
  hits: number;
  ping: number | null;
};

export type DashboardData = {
  dnsCount: number;
  userCount: number;
  activeUsers: number;
  onlineDay: number;
  avgPing: number | null;
  series: DayPoint[];
  recent: HeartbeatRow[];
  settings: Settings;
};

export type DnsOption = { id: string; name: string; enabled: boolean };

export type Mut<T> = { ok: true; data: T } | { ok: false; error: string };
