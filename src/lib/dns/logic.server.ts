import { getSql, type Sql } from "@/lib/db";
import {
  hashPassword,
  hashToken,
  installCode,
  newId,
  newToken,
  verifyPassword,
} from "./crypto.server";
import type {
  AppUserRow,
  DashboardData,
  DayPoint,
  DnsCategory,
  DnsInput,
  DnsOption,
  DnsProfile,
  HeartbeatRow,
  Mut,
  Settings,
  SettingsInput,
  UserInput,
} from "./types";

const CATEGORIES = new Set(["gaming", "streaming", "general", "privacy"]);
const IPV4 =
  /^(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)$/;
const HOST =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
const USERNAME = /^[a-z0-9_]{3,24}$/;
const VERSION = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/;

type Row = Record<string, unknown>;

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function text(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (value == null) return "";
  return String(value);
}

function textOrNull(value: unknown): string | null {
  const out = text(value).trim();
  return out.length ? out : null;
}

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function numOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? Math.round(n) : null;
}

function flag(value: unknown): boolean {
  return value === true || value === "t" || value === "true" || value === 1;
}

function isUnique(error: unknown): boolean {
  const err = error as { code?: string; message?: string };
  return err?.code === "23505" || /unique|duplicate/i.test(err?.message ?? "");
}

function mapSettings(row: Row): Settings {
  return {
    id: text(row.id),
    name: text(row.name),
    installCode: text(row.install_code),
    announcement: text(row.announcement),
    maintenance: flag(row.maintenance),
    minAppVersion: text(row.min_app_version) || "1.0.0",
    defaultDnsId: textOrNull(row.default_dns_id),
  };
}

function mapDns(row: Row): DnsProfile {
  const category = text(row.category);
  return {
    id: text(row.id),
    name: text(row.name),
    primaryDns: text(row.primary_dns),
    secondaryDns: text(row.secondary_dns),
    dotHost: text(row.dot_host),
    category: (CATEGORIES.has(category) ? category : "general") as DnsCategory,
    games: text(row.games),
    region: text(row.region),
    priority: num(row.priority),
    enabled: flag(row.enabled),
    notes: text(row.notes),
    expectedPingMs: numOrNull(row.expected_ping_ms),
    updatedAt: text(row.updated_at),
  };
}

function mapUser(row: Row): AppUserRow {
  const status = text(row.status) === "suspended" ? "suspended" : "active";
  const plan = text(row.plan) === "pro" ? "pro" : "free";
  return {
    id: text(row.id),
    username: text(row.username),
    displayName: text(row.display_name),
    status,
    plan,
    selectedDnsId: textOrNull(row.selected_dns_id),
    selectedDnsName: text(row.dns_name),
    notes: text(row.notes),
    deviceName: text(row.device_name),
    appVersion: text(row.app_version),
    lastPingMs: numOrNull(row.last_ping_ms),
    lastGame: text(row.last_game),
    lastSeenAt: textOrNull(row.last_seen_at),
    createdAt: text(row.created_at),
  };
}

function mapBeat(row: Row): HeartbeatRow {
  return {
    id: text(row.id),
    username: text(row.username),
    dnsName: text(row.dns_name),
    pingMs: numOrNull(row.ping_ms),
    game: text(row.game),
    network: text(row.network),
    createdAt: text(row.created_at),
  };
}

const SEEDS: Array<Omit<DnsInput, "id" | "enabled"> & { enabled: boolean }> = [
  {
    name: "شکن",
    primaryDns: "178.22.122.100",
    secondaryDns: "185.51.200.2",
    dotHost: "",
    category: "gaming",
    games: "پابجی، کالاف، فری‌فایر",
    region: "ایران",
    priority: 10,
    enabled: true,
    notes: "نمونهٔ پرکاربرد. اگر کند بود خاموشش کن یا مال خودت را بگذار.",
    expectedPingMs: 18,
  },
  {
    name: "کلادفلر",
    primaryDns: "1.1.1.1",
    secondaryDns: "1.0.0.1",
    dotHost: "one.one.one.one",
    category: "gaming",
    games: "عمومی بازی",
    region: "جهانی",
    priority: 20,
    enabled: true,
    notes: "پایدار برای شروع. DoT هم دارد.",
    expectedPingMs: 24,
  },
  {
    name: "گوگل",
    primaryDns: "8.8.8.8",
    secondaryDns: "8.8.4.4",
    dotHost: "dns.google",
    category: "general",
    games: "وب و بازی",
    region: "جهانی",
    priority: 30,
    enabled: true,
    notes: "وقتی بقیه ناپایدارند، این را پیش‌فرض بگذار.",
    expectedPingMs: 28,
  },
  {
    name: "کواد۹",
    primaryDns: "9.9.9.9",
    secondaryDns: "149.112.112.112",
    dotHost: "dns.quad9.net",
    category: "privacy",
    games: "",
    region: "جهانی",
    priority: 40,
    enabled: false,
    notes: "بدافزار را بلوکه می‌کند. برای پینگ بازی اولویت اول نیست.",
    expectedPingMs: 32,
  },
];

async function seedProfiles(sql: Sql, ownerId: string): Promise<string | null> {
  let first: string | null = null;
  for (const seed of SEEDS) {
    const id = newId();
    if (!first && seed.enabled) first = id;
    await sql`
      insert into dns_profiles (
        id, owner_id, name, primary_dns, secondary_dns, dot_host, category,
        games, region, priority, enabled, notes, expected_ping_ms
      ) values (
        ${id}, ${ownerId}, ${seed.name}, ${seed.primaryDns}, ${seed.secondaryDns},
        ${seed.dotHost}, ${seed.category}, ${seed.games}, ${seed.region},
        ${seed.priority}, ${seed.enabled}, ${seed.notes}, ${seed.expectedPingMs}
      )
    `;
  }
  return first;
}

export async function ensureWorkspace(ownerId: string): Promise<Settings> {
  const sql = await getSql();
  const existing = await sql<Row>`
    select * from workspaces where owner_id = ${ownerId} limit 1
  `;
  if (existing[0]) {
    await ensureSeed(sql, ownerId, text(existing[0].id));
    const fresh = await sql<Row>`
      select * from workspaces where owner_id = ${ownerId} limit 1
    `;
    return mapSettings(fresh[0] ?? existing[0]);
  }

  const id = newId();
  let created = false;
  for (let attempt = 0; attempt < 4 && !created; attempt += 1) {
    try {
      await sql`
        insert into workspaces (
          id, owner_id, name, install_code, announcement, min_app_version
        ) values (
          ${id},
          ${ownerId},
          ${"DnsAlpha"},
          ${installCode()},
          ${"DNS را از فهرست انتخاب کن تا مسیر بازی پایدارتر شود."},
          ${"1.0.0"}
        )
      `;
      created = true;
    } catch (error) {
      if (!isUnique(error)) throw error;
      const raced = await sql<Row>`
        select * from workspaces where owner_id = ${ownerId} limit 1
      `;
      if (raced[0]) return mapSettings(raced[0]);
    }
  }
  if (!created) throw new Error("ساخت فضای پنل انجام نشد.");
  const defaultId = await seedProfiles(sql, ownerId);
  if (defaultId) {
    await sql`
      update workspaces set default_dns_id = ${defaultId} where id = ${id}
    `;
  }
  const row = await sql<Row>`select * from workspaces where id = ${id}`;
  return mapSettings(row[0]);
}

async function ensureSeed(sql: Sql, ownerId: string, workspaceId: string) {
  const count = await sql<Row>`
    select count(*)::int as c from dns_profiles where owner_id = ${ownerId}
  `;
  if (num(count[0]?.c) > 0) return;
  const defaultId = await seedProfiles(sql, ownerId);
  if (!defaultId) return;
  await sql`
    update workspaces
    set default_dns_id = ${defaultId}
    where id = ${workspaceId} and default_dns_id is null
  `;
}

export async function loadDashboard(ownerId: string): Promise<DashboardData> {
  const settings = await ensureWorkspace(ownerId);
  const sql = await getSql();
  const [dnsCount, userCount, activeUsers, onlineDay, avgRow, series, recent] =
    await Promise.all([
      sql<Row>`
        select count(*)::int as c from dns_profiles
        where owner_id = ${ownerId} and enabled = true
      `,
      sql<Row>`select count(*)::int as c from app_users where owner_id = ${ownerId}`,
      sql<Row>`
        select count(*)::int as c from app_users
        where owner_id = ${ownerId} and status = 'active'
      `,
      sql<Row>`
        select count(*)::int as c from app_users
        where owner_id = ${ownerId}
          and status = 'active'
          and last_seen_at > now() - interval '24 hours'
      `,
      sql<Row>`
        select round(avg(ping_ms))::int as avg from heartbeats
        where owner_id = ${ownerId}
          and ping_ms is not null
          and created_at > now() - interval '24 hours'
      `,
      sql<Row>`
        select to_char(date_trunc('day', created_at), 'YYYY-MM-DD') as day,
               count(*)::int as hits,
               case when count(ping_ms) = 0 then null
                    else round(avg(ping_ms))::int end as ping
        from heartbeats
        where owner_id = ${ownerId}
          and created_at > now() - interval '7 days'
        group by 1
        order by 1
      `,
      sql<Row>`
        select h.id, h.ping_ms, h.game, h.network, h.created_at,
               u.username, coalesce(d.name, '') as dns_name
        from heartbeats h
        join app_users u on u.id = h.user_id
        left join dns_profiles d on d.id = h.dns_id
        where h.owner_id = ${ownerId}
        order by h.created_at desc
        limit 8
      `,
    ]);

  const points: DayPoint[] = series.map((row) => ({
    day: text(row.day).slice(0, 10),
    hits: num(row.hits),
    ping: numOrNull(row.ping),
  }));

  return {
    dnsCount: num(dnsCount[0]?.c),
    userCount: num(userCount[0]?.c),
    activeUsers: num(activeUsers[0]?.c),
    onlineDay: num(onlineDay[0]?.c),
    avgPing: numOrNull(avgRow[0]?.avg),
    series: points,
    recent: recent.map(mapBeat),
    settings,
  };
}

export async function listDns(ownerId: string): Promise<DnsProfile[]> {
  await ensureWorkspace(ownerId);
  const sql = await getSql();
  const rows = await sql<Row>`
    select * from dns_profiles
    where owner_id = ${ownerId}
    order by priority asc, name asc
  `;
  return rows.map(mapDns);
}

export async function listDnsOptions(ownerId: string): Promise<DnsOption[]> {
  const rows = await listDns(ownerId);
  return rows.map((row) => ({ id: row.id, name: row.name, enabled: row.enabled }));
}

function parseDns(input: DnsInput): Mut<DnsInput> {
  const name = input.name.trim().slice(0, 40);
  const primary = input.primaryDns.trim();
  const secondary = input.secondaryDns.trim();
  const dotHost = input.dotHost.trim().toLowerCase();
  const category = input.category.trim();
  const games = input.games.trim().slice(0, 120);
  const region = input.region.trim().slice(0, 40);
  const notes = input.notes.trim().slice(0, 400);
  const priority = Math.round(Number(input.priority));
  if (name.length < 2) return { ok: false, error: "نام DNS حداقل ۲ حرف باشد." };
  if (!IPV4.test(primary) || !IPV4.test(secondary)) {
    return { ok: false, error: "آدرس اصلی و دوم باید IPv4 درست باشند. مثل 1.1.1.1" };
  }
  if (primary === secondary) {
    return { ok: false, error: "آدرس اصلی و دوم نباید یکی باشند." };
  }
  if (dotHost && !HOST.test(dotHost)) {
    return { ok: false, error: "میزبان DoT درست نیست. خالی بگذار یا مثل dns.google بنویس." };
  }
  if (!CATEGORIES.has(category)) return { ok: false, error: "دسته را انتخاب کن." };
  if (!Number.isFinite(priority) || priority < 1 || priority > 999) {
    return { ok: false, error: "اولویت باید بین ۱ و ۹۹۹ باشد." };
  }
  let expected: number | null = null;
  if (input.expectedPingMs != null && input.expectedPingMs !== ("" as unknown)) {
    expected = Math.round(Number(input.expectedPingMs));
    if (!Number.isFinite(expected) || expected < 1 || expected > 999) {
      return { ok: false, error: "پینگ حدودی باید بین ۱ و ۹۹۹ باشد، یا خالی." };
    }
  }
  return {
    ok: true,
    data: {
      id: input.id,
      name,
      primaryDns: primary,
      secondaryDns: secondary,
      dotHost,
      category,
      games,
      region,
      priority,
      enabled: Boolean(input.enabled),
      notes,
      expectedPingMs: expected,
    },
  };
}

export async function saveDns(ownerId: string, input: DnsInput): Promise<Mut<DnsProfile>> {
  await ensureWorkspace(ownerId);
  const parsed = parseDns(input);
  if (!parsed.ok) return parsed;
  const data = parsed.data;
  const sql = await getSql();
  if (data.id) {
    const rows = await sql<Row>`
      update dns_profiles set
        name = ${data.name},
        primary_dns = ${data.primaryDns},
        secondary_dns = ${data.secondaryDns},
        dot_host = ${data.dotHost},
        category = ${data.category},
        games = ${data.games},
        region = ${data.region},
        priority = ${data.priority},
        enabled = ${data.enabled},
        notes = ${data.notes},
        expected_ping_ms = ${data.expectedPingMs},
        updated_at = now()
      where id = ${data.id} and owner_id = ${ownerId}
      returning *
    `;
    if (!rows[0]) return { ok: false, error: "این DNS پیدا نشد." };
    return { ok: true, data: mapDns(rows[0]) };
  }
  const id = newId();
  const rows = await sql<Row>`
    insert into dns_profiles (
      id, owner_id, name, primary_dns, secondary_dns, dot_host, category,
      games, region, priority, enabled, notes, expected_ping_ms
    ) values (
      ${id}, ${ownerId}, ${data.name}, ${data.primaryDns}, ${data.secondaryDns},
      ${data.dotHost}, ${data.category}, ${data.games}, ${data.region},
      ${data.priority}, ${data.enabled}, ${data.notes}, ${data.expectedPingMs}
    )
    returning *
  `;
  return { ok: true, data: mapDns(rows[0]) };
}

export async function setDnsEnabled(
  ownerId: string,
  id: string,
  enabled: boolean,
): Promise<Mut<DnsProfile>> {
  await ensureWorkspace(ownerId);
  const sql = await getSql();
  const rows = await sql<Row>`
    update dns_profiles
    set enabled = ${enabled}, updated_at = now()
    where id = ${id} and owner_id = ${ownerId}
    returning *
  `;
  if (!rows[0]) return { ok: false, error: "این DNS پیدا نشد." };
  return { ok: true, data: mapDns(rows[0]) };
}

export async function deleteDns(ownerId: string, id: string): Promise<Mut<{ id: string }>> {
  await ensureWorkspace(ownerId);
  const sql = await getSql();
  await sql`
    update app_users set selected_dns_id = null
    where owner_id = ${ownerId} and selected_dns_id = ${id}
  `;
  await sql`
    update workspaces set default_dns_id = null
    where owner_id = ${ownerId} and default_dns_id = ${id}
  `;
  const rows = await sql<Row>`
    delete from dns_profiles where id = ${id} and owner_id = ${ownerId} returning id
  `;
  if (!rows[0]) return { ok: false, error: "این DNS پیدا نشد." };
  return { ok: true, data: { id } };
}

export async function listUsers(ownerId: string, query: string): Promise<AppUserRow[]> {
  await ensureWorkspace(ownerId);
  const safe = query.replace(/[%_]/g, "").trim().slice(0, 40);
  const like = `%${safe}%`;
  const sql = await getSql();
  const rows = await sql<Row>`
    select u.*, coalesce(d.name, '') as dns_name
    from app_users u
    left join dns_profiles d
      on d.id = u.selected_dns_id and d.owner_id = u.owner_id
    where u.owner_id = ${ownerId}
      and (
        ${safe} = ''
        or u.username ilike ${like}
        or u.display_name ilike ${like}
      )
    order by u.last_seen_at desc nulls last, u.created_at desc
    limit 200
  `;
  return rows.map(mapUser);
}

function parseUser(input: UserInput, creating: boolean): Mut<UserInput> {
  const username = input.username.trim().toLowerCase();
  const displayName = input.displayName.trim().slice(0, 40);
  const password = input.password;
  const notes = input.notes.trim().slice(0, 400);
  const status = input.status === "suspended" ? "suspended" : "active";
  const plan = input.plan === "pro" ? "pro" : "free";
  if (!USERNAME.test(username)) {
    return {
      ok: false,
      error: "نام کاربری ۳ تا ۲۴ حرف انگلیسی، عدد یا _ باشد.",
    };
  }
  if (creating && password.length < 8) {
    return { ok: false, error: "رمز کاربر حداقل ۸ کاراکتر باشد." };
  }
  if (!creating && password.length > 0 && password.length < 8) {
    return { ok: false, error: "رمز جدید حداقل ۸ کاراکتر باشد، یا خالی بگذار." };
  }
  if (password.length > 72) return { ok: false, error: "رمز خیلی بلند است." };
  return {
    ok: true,
    data: {
      id: input.id,
      username,
      displayName: displayName || username,
      password,
      status,
      plan,
      selectedDnsId: input.selectedDnsId || null,
      notes,
    },
  };
}

async function assertDns(sql: Sql, ownerId: string, dnsId: string | null) {
  if (!dnsId) return { ok: true as const, id: null };
  const rows = await sql<Row>`
    select id from dns_profiles where id = ${dnsId} and owner_id = ${ownerId} limit 1
  `;
  if (!rows[0]) return { ok: false as const, error: "DNS انتخاب‌شده مال این پنل نیست." };
  return { ok: true as const, id: dnsId };
}

export async function saveUser(ownerId: string, input: UserInput): Promise<Mut<AppUserRow>> {
  await ensureWorkspace(ownerId);
  const creating = !input.id;
  const parsed = parseUser(input, creating);
  if (!parsed.ok) return parsed;
  const data = parsed.data;
  const sql = await getSql();
  const dns = await assertDns(sql, ownerId, data.selectedDnsId);
  if (!dns.ok) return dns;

  try {
    if (creating) {
      const id = newId();
      const passwordHash = await hashPassword(data.password);
      await sql`
        insert into app_users (
          id, owner_id, username, display_name, password_hash, status, plan,
          selected_dns_id, notes
        ) values (
          ${id}, ${ownerId}, ${data.username}, ${data.displayName}, ${passwordHash},
          ${data.status}, ${data.plan}, ${dns.id}, ${data.notes}
        )
      `;
    } else {
      const current = await sql<Row>`
        select id from app_users where id = ${data.id} and owner_id = ${ownerId} limit 1
      `;
      if (!current[0]) return { ok: false, error: "کاربر پیدا نشد." };
      if (data.password) {
        const passwordHash = await hashPassword(data.password);
        await sql`
          update app_users set
            username = ${data.username},
            display_name = ${data.displayName},
            password_hash = ${passwordHash},
            status = ${data.status},
            plan = ${data.plan},
            selected_dns_id = ${dns.id},
            notes = ${data.notes}
          where id = ${data.id} and owner_id = ${ownerId}
        `;
      } else {
        await sql`
          update app_users set
            username = ${data.username},
            display_name = ${data.displayName},
            status = ${data.status},
            plan = ${data.plan},
            selected_dns_id = ${dns.id},
            notes = ${data.notes}
          where id = ${data.id} and owner_id = ${ownerId}
        `;
      }
    }
  } catch (error) {
    if (isUnique(error)) return { ok: false, error: "این نام کاربری قبلاً گرفته شده." };
    throw error;
  }

  const saved = await sql<Row>`
    select u.*, coalesce(d.name, '') as dns_name
    from app_users u
    left join dns_profiles d
      on d.id = u.selected_dns_id and d.owner_id = u.owner_id
    where u.owner_id = ${ownerId} and u.username = ${data.username}
    limit 1
  `;
  if (!saved[0]) return { ok: false, error: "ذخیره انجام شد ولی خواندن کاربر شکست خورد." };
  return { ok: true, data: mapUser(saved[0]) };
}

export async function deleteUser(ownerId: string, id: string): Promise<Mut<{ id: string }>> {
  await ensureWorkspace(ownerId);
  const sql = await getSql();
  const rows = await sql<Row>`
    delete from app_users where id = ${id} and owner_id = ${ownerId} returning id
  `;
  if (!rows[0]) return { ok: false, error: "کاربر پیدا نشد." };
  return { ok: true, data: { id } };
}

export async function listActivity(ownerId: string, query: string): Promise<HeartbeatRow[]> {
  await ensureWorkspace(ownerId);
  const safe = query.replace(/[%_]/g, "").trim().slice(0, 40);
  const like = `%${safe}%`;
  const sql = await getSql();
  const rows = await sql<Row>`
    select h.id, h.ping_ms, h.game, h.network, h.created_at,
           u.username, coalesce(d.name, '') as dns_name
    from heartbeats h
    join app_users u on u.id = h.user_id
    left join dns_profiles d on d.id = h.dns_id
    where h.owner_id = ${ownerId}
      and (${safe} = '' or u.username ilike ${like} or h.game ilike ${like})
    order by h.created_at desc
    limit 100
  `;
  return rows.map(mapBeat);
}

export async function loadSettings(ownerId: string): Promise<{
  settings: Settings;
  dns: DnsOption[];
}> {
  const settings = await ensureWorkspace(ownerId);
  const dns = await listDnsOptions(ownerId);
  return { settings, dns };
}

export async function saveSettings(
  ownerId: string,
  input: SettingsInput,
): Promise<Mut<Settings>> {
  await ensureWorkspace(ownerId);
  const name = input.name.trim().slice(0, 40);
  const announcement = input.announcement.trim().slice(0, 280);
  const minAppVersion = input.minAppVersion.trim();
  if (name.length < 2) return { ok: false, error: "نام پنل حداقل ۲ حرف باشد." };
  if (!VERSION.test(minAppVersion)) {
    return { ok: false, error: "نسخه را مثل 1.0.0 بنویس." };
  }
  const sql = await getSql();
  const dns = await assertDns(sql, ownerId, input.defaultDnsId);
  if (!dns.ok) return dns;
  const rows = await sql<Row>`
    update workspaces set
      name = ${name},
      announcement = ${announcement},
      maintenance = ${Boolean(input.maintenance)},
      min_app_version = ${minAppVersion},
      default_dns_id = ${dns.id}
    where owner_id = ${ownerId}
    returning *
  `;
  if (!rows[0]) return { ok: false, error: "تنظیمات پیدا نشد." };
  return { ok: true, data: mapSettings(rows[0]) };
}

type PublicDns = {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  dot_host: string;
  category: string;
  games: string;
  region: string;
  priority: number;
  notes: string;
  expected_ping_ms: number | null;
  is_default: boolean;
};

type PublicUser = {
  id: string;
  username: string;
  display_name: string;
  plan: string;
  status: string;
  selected_dns_id: string | null;
};

function publicUser(row: AppUserRow): PublicUser {
  return {
    id: row.id,
    username: row.username,
    display_name: row.displayName,
    plan: row.plan,
    status: row.status,
    selected_dns_id: row.selectedDnsId,
  };
}

async function bundle(ownerId: string, user: AppUserRow) {
  const settings = await ensureWorkspace(ownerId);
  const profiles = (await listDns(ownerId)).filter((row) => row.enabled);
  let defaultId = settings.defaultDnsId;
  if (!profiles.some((row) => row.id === defaultId)) {
    defaultId = profiles[0]?.id ?? null;
  }
  const dns: PublicDns[] = profiles.map((row) => ({
    id: row.id,
    name: row.name,
    primary: row.primaryDns,
    secondary: row.secondaryDns,
    dot_host: row.dotHost,
    category: row.category,
    games: row.games,
    region: row.region,
    priority: row.priority,
    notes: row.notes,
    expected_ping_ms: row.expectedPingMs,
    is_default: row.id === defaultId,
  }));
  return {
    ok: true as const,
    user: publicUser(user),
    settings: {
      name: settings.name,
      announcement: settings.announcement,
      maintenance: settings.maintenance,
      min_app_version: settings.minAppVersion,
      default_dns_id: defaultId,
    },
    dns,
  };
}

async function workspaceByCode(code: string): Promise<Settings> {
  const normalized = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{8}$/.test(normalized)) {
    throw new ApiError(400, "کد نصب باید ۸ حرف باشد. از تنظیمات پنل کپی کن.");
  }
  const sql = await getSql();
  const rows = await sql<Row>`
    select * from workspaces where install_code = ${normalized} limit 1
  `;
  if (!rows[0]) throw new ApiError(404, "کد نصب پیدا نشد.");
  return mapSettings(rows[0]);
}

async function userByName(ownerId: string, username: string): Promise<Row | null> {
  const sql = await getSql();
  const rows = await sql<Row>`
    select * from app_users
    where owner_id = ${ownerId} and username = ${username}
    limit 1
  `;
  return rows[0] ?? null;
}

async function issueToken(userId: string): Promise<string> {
  const sql = await getSql();
  const minted = newToken();
  const id = newId();
  await sql`
    insert into app_tokens (id, user_id, token_hash)
    values (${id}, ${userId}, ${minted.hash})
  `;
  await sql`
    delete from app_tokens
    where user_id = ${userId}
      and id not in (
        select id from app_tokens
        where user_id = ${userId}
        order by created_at desc
        limit 5
      )
  `;
  return minted.token;
}

function versionOlder(app: string, min: string): boolean {
  const left = app.split(".").map((part) => Number.parseInt(part, 10) || 0);
  const right = min.split(".").map((part) => Number.parseInt(part, 10) || 0);
  for (let i = 0; i < 3; i += 1) {
    const a = left[i] ?? 0;
    const b = right[i] ?? 0;
    if (a < b) return true;
    if (a > b) return false;
  }
  return false;
}

async function loadUser(ownerId: string, id: string): Promise<AppUserRow> {
  const sql = await getSql();
  const rows = await sql<Row>`
    select u.*, coalesce(d.name, '') as dns_name
    from app_users u
    left join dns_profiles d
      on d.id = u.selected_dns_id and d.owner_id = u.owner_id
    where u.id = ${id} and u.owner_id = ${ownerId}
    limit 1
  `;
  if (!rows[0]) throw new ApiError(404, "کاربر پیدا نشد.");
  return mapUser(rows[0]);
}

export async function registerAppUser(body: Record<string, unknown>) {
  const settings = await workspaceByCode(text(body.install_code));
  if (settings.maintenance) {
    throw new ApiError(503, "پنل در حالت تعمیر است. ثبت‌نام کمی بعد باز می‌شود.");
  }
  const parsed = parseUser(
    {
      username: text(body.username),
      displayName: text(body.display_name),
      password: text(body.password),
      status: "active",
      plan: "free",
      selectedDnsId: null,
      notes: "",
    },
    true,
  );
  if (!parsed.ok) throw new ApiError(400, parsed.error);
  const ownerId = await ownerOf(settings.id);
  const device = text(body.device_name).slice(0, 80);
  const sql = await getSql();
  const id = newId();
  const passwordHash = await hashPassword(parsed.data.password);
  try {
    await sql`
      insert into app_users (
        id, owner_id, username, display_name, password_hash, device_name, selected_dns_id
      ) values (
        ${id}, ${ownerId}, ${parsed.data.username}, ${parsed.data.displayName},
        ${passwordHash}, ${device}, ${settings.defaultDnsId}
      )
    `;
  } catch (error) {
    if (isUnique(error)) throw new ApiError(409, "این نام کاربری قبلاً ثبت شده.");
    throw error;
  }
  const token = await issueToken(id);
  const user = await loadUser(ownerId, id);
  return { token, ...(await bundle(ownerId, user)) };
}

async function ownerOf(workspaceId: string): Promise<string> {
  const sql = await getSql();
  const rows = await sql<Row>`select owner_id from workspaces where id = ${workspaceId}`;
  return text(rows[0]?.owner_id);
}

export async function loginAppUser(body: Record<string, unknown>) {
  const settings = await workspaceByCode(text(body.install_code));
  const username = text(body.username).toLowerCase();
  const password = text(body.password);
  const ownerId = await ownerOf(settings.id);
  const row = USERNAME.test(username) ? await userByName(ownerId, username) : null;
  const stored = row ? text(row.password_hash) : "";
  const match = stored ? await verifyPassword(password, stored) : false;
  if (!row || !match) throw new ApiError(401, "نام کاربری یا رمز اشتباه است.");
  if (text(row.status) === "suspended") {
    throw new ApiError(403, "این حساب مسدود شده. از پنل رفع مسدودی کن.");
  }
  const token = await issueToken(text(row.id));
  const user = await loadUser(ownerId, text(row.id));
  return { token, ...(await bundle(ownerId, user)) };
}

type Session = { ownerId: string; user: AppUserRow };

async function sessionFromToken(token: string): Promise<Session> {
  if (!token) throw new ApiError(401, "توکن لازم است. اول وارد شو.");
  const sql = await getSql();
  const rows = await sql<Row>`
    select t.id as token_id, u.id as user_id, u.owner_id, u.status
    from app_tokens t
    join app_users u on u.id = t.user_id
    where t.token_hash = ${hashToken(token)}
    limit 1
  `;
  if (!rows[0]) throw new ApiError(401, "توکن نامعتبر است. دوباره وارد شو.");
  if (text(rows[0].status) === "suspended") {
    throw new ApiError(403, "این حساب مسدود شده.");
  }
  await sql`update app_tokens set last_used_at = now() where id = ${text(rows[0].token_id)}`;
  const ownerId = text(rows[0].owner_id);
  const user = await loadUser(ownerId, text(rows[0].user_id));
  return { ownerId, user };
}

export async function bootstrapForToken(token: string) {
  const session = await sessionFromToken(token);
  return bundle(session.ownerId, session.user);
}

export async function logoutToken(token: string) {
  if (!token) return { ok: true as const };
  const sql = await getSql();
  await sql`delete from app_tokens where token_hash = ${hashToken(token)}`;
  return { ok: true as const };
}

export async function selectDnsForToken(token: string, dnsId: string) {
  const session = await sessionFromToken(token);
  const sql = await getSql();
  const rows = await sql<Row>`
    select id from dns_profiles
    where id = ${dnsId} and owner_id = ${session.ownerId} and enabled = true
    limit 1
  `;
  if (!rows[0]) throw new ApiError(404, "این DNS فعال نیست.");
  await sql`
    update app_users set selected_dns_id = ${dnsId}
    where id = ${session.user.id} and owner_id = ${session.ownerId}
  `;
  return { ok: true as const, selected_dns_id: dnsId };
}

export async function heartbeatForToken(token: string, body: Record<string, unknown>) {
  const session = await sessionFromToken(token);
  const settings = await ensureWorkspace(session.ownerId);
  const appVersion = text(body.app_version).slice(0, 20);
  if (appVersion && VERSION.test(appVersion) && versionOlder(appVersion, settings.minAppVersion)) {
    throw new ApiError(426, `نسخهٔ اپ قدیمی است. حداقل ${settings.minAppVersion} لازم است.`);
  }
  let ping = numOrNull(body.ping_ms);
  if (ping != null && (ping < 0 || ping > 10000)) {
    throw new ApiError(400, "پینگ باید بین ۰ و ۱۰۰۰۰ میلی‌ثانیه باشد.");
  }
  const game = text(body.game).slice(0, 40);
  const network = text(body.network).slice(0, 40);
  const device = text(body.device_name).slice(0, 80);
  let dnsId = text(body.dns_id);
  const sql = await getSql();
  if (dnsId) {
    const rows = await sql<Row>`
      select id from dns_profiles
      where id = ${dnsId} and owner_id = ${session.ownerId} and enabled = true
      limit 1
    `;
    if (!rows[0]) dnsId = "";
  }
  const storedDns = dnsId || null;
  const recent = await sql<Row>`
    select id from heartbeats
    where user_id = ${session.user.id}
      and created_at > now() - interval '15 seconds'
    order by created_at desc
    limit 1
  `;
  if (recent[0]) {
    await sql`
      update heartbeats set
        dns_id = ${storedDns},
        ping_ms = ${ping},
        game = ${game},
        network = ${network},
        created_at = now()
      where id = ${text(recent[0].id)}
    `;
  } else {
    await sql`
      insert into heartbeats (id, owner_id, user_id, dns_id, ping_ms, game, network)
      values (${newId()}, ${session.ownerId}, ${session.user.id}, ${storedDns}, ${ping}, ${game}, ${network})
    `;
  }
  await sql`
    update app_users set
      last_seen_at = now(),
      last_ping_ms = ${ping},
      last_game = ${game},
      app_version = case when ${appVersion} = '' then app_version else ${appVersion} end,
      device_name = case when ${device} = '' then device_name else ${device} end,
      selected_dns_id = coalesce(${storedDns}, selected_dns_id)
    where id = ${session.user.id}
  `;
  return { ok: true as const, accepted: true };
}
