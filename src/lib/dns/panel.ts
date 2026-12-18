import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import type { DnsInput, SettingsInput, UserInput } from "./types";

function asObject(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object") return {};
  return input as Record<string, unknown>;
}

export const getDashboard = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { loadDashboard } = await import("./logic.server");
    return loadDashboard(context.userId);
  });

export const getDnsList = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { listDns, loadSettings } = await import("./logic.server");
    const [rows, settings] = await Promise.all([
      listDns(context.userId),
      loadSettings(context.userId),
    ]);
    return { rows, defaultDnsId: settings.settings.defaultDnsId };
  });

export const saveDnsProfile = createServerFn({ method: "POST" })
  .validator((input: unknown) => asObject(input) as DnsInput)
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const { saveDns } = await import("./logic.server");
    return saveDns(context.userId, data);
  });

export const toggleDnsProfile = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const body = asObject(input);
    return { id: String(body.id ?? ""), enabled: Boolean(body.enabled) };
  })
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const { setDnsEnabled } = await import("./logic.server");
    return setDnsEnabled(context.userId, data.id, data.enabled);
  });

export const removeDnsProfile = createServerFn({ method: "POST" })
  .validator((input: unknown) => String(asObject(input).id ?? ""))
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const { deleteDns } = await import("./logic.server");
    return deleteDns(context.userId, data);
  });

export const getUsers = createServerFn({ method: "GET" })
  .validator((input: unknown) => (typeof input === "string" ? input : ""))
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const { listUsers, listDnsOptions } = await import("./logic.server");
    const [users, dns] = await Promise.all([
      listUsers(context.userId, data),
      listDnsOptions(context.userId),
    ]);
    return { users, dns };
  });

export const saveAppUser = createServerFn({ method: "POST" })
  .validator((input: unknown) => asObject(input) as UserInput)
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const { saveUser } = await import("./logic.server");
    return saveUser(context.userId, data);
  });

export const removeAppUser = createServerFn({ method: "POST" })
  .validator((input: unknown) => String(asObject(input).id ?? ""))
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const { deleteUser } = await import("./logic.server");
    return deleteUser(context.userId, data);
  });

export const getActivity = createServerFn({ method: "GET" })
  .validator((input: unknown) => (typeof input === "string" ? input : ""))
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const { listActivity } = await import("./logic.server");
    return listActivity(context.userId, data);
  });

export const getSettings = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { loadSettings } = await import("./logic.server");
    return loadSettings(context.userId);
  });

export const savePanelSettings = createServerFn({ method: "POST" })
  .validator((input: unknown) => asObject(input) as SettingsInput)
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const { saveSettings } = await import("./logic.server");
    return saveSettings(context.userId, data);
  });
