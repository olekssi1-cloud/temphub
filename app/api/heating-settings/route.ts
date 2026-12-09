import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { sql } from "../../../lib/db";
import { getFirebaseMessaging } from "../../../lib/firebase-admin";

export const dynamic = "force-dynamic";

function reply(data: object, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

function authorized(request: NextRequest, secret: string | undefined) {
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret ?? ""}`);
  return !!secret && actual.length === expected.length && timingSafeEqual(actual, expected);
}

function validId(id: number) {
  return Number.isInteger(id) && id > 0 && id <= 2147483647;
}

export async function GET(request: NextRequest) {
  const id = Number(request.nextUrl.searchParams.get("device_id"));
  if (!validId(id)) return reply({ error: "Некоректний номер відділу" }, 400);
  try {
    const rows = await sql`
      SELECT enabled, on_temp, off_temp, notify_on_stop,
             CASE WHEN reported_at > now() - interval '5 minutes' THEN relay_state END AS relay_state,
             CASE WHEN reported_at > now() - interval '5 minutes' THEN duct_temp END AS duct_temp
      FROM heating_settings WHERE device_id = ${id}
    `;
    return reply(rows[0] ?? {
      enabled: false, on_temp: 45, off_temp: 32, notify_on_stop: false,
      relay_state: null, duct_temp: null,
    });
  } catch {
    return reply({ error: "Не вдалося прочитати налаштування опалення" }, 503);
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const { device_id: id, enabled, on_temp: on, off_temp: off, notify_on_stop: notify } = body ?? {};
  if (!validId(id) || typeof enabled !== "boolean" || typeof notify !== "boolean" ||
      !Number.isFinite(on) || !Number.isFinite(off) || off < 0 || on > 100 || off >= on) {
    return reply({ error: "Пороги мають бути від 0 до 100 °C. Пуск має бути вищим за стоп." }, 400);
  }
  try {
    await sql`
      INSERT INTO heating_settings (device_id, enabled, on_temp, off_temp, notify_on_stop)
      VALUES (${id}, ${enabled}, ${on}, ${off}, ${notify})
      ON CONFLICT (device_id) DO UPDATE SET enabled = EXCLUDED.enabled,
        on_temp = EXCLUDED.on_temp, off_temp = EXCLUDED.off_temp,
        notify_on_stop = EXCLUDED.notify_on_stop
    `;
    return reply({ ok: true });
  } catch {
    return reply({ error: "Не вдалося зберегти налаштування опалення" }, 503);
  }
}

export async function PUT(request: NextRequest) {
  if (!authorized(request, process.env.HEATING_DEVICE_TOKEN)) {
    return reply({ error: "Unauthorized" }, 401);
  }
  const body = await request.json().catch(() => null);
  const { device_id: id, relay_state: relay, duct_temp: temp, cooldown_event_id: event } = body ?? {};
  if (!validId(id) || typeof relay !== "boolean" ||
      (temp !== null && (!Number.isFinite(temp) || temp < -55 || temp > 125)) ||
      (event !== undefined && (relay || temp === null || typeof event !== "string" ||
        !/^[a-zA-Z0-9-]{1,80}$/.test(event)))) {
    return reply({ error: "Invalid telemetry" }, 400);
  }
  try {
    await sql`
      WITH report AS (
        INSERT INTO heating_settings (device_id, relay_state, duct_temp, reported_at)
      VALUES (${id}, ${relay}, ${temp}, now())
      ON CONFLICT (device_id) DO UPDATE SET relay_state = EXCLUDED.relay_state,
        duct_temp = EXCLUDED.duct_temp, reported_at = EXCLUDED.reported_at
        RETURNING device_id, duct_temp, reported_at
      )
      INSERT INTO heating_temperature_logs (device_id, duct_temp, recorded_at)
      SELECT device_id, duct_temp, reported_at FROM report
      WHERE ${event === undefined}
    `;
    if (!event) return reply({ ok: true });
    const claimed = await sql`
      INSERT INTO heating_stop_events (device_id, event_id)
      SELECT device_id, ${event} FROM heating_settings
      WHERE device_id = ${id} AND enabled AND notify_on_stop
      ON CONFLICT DO NOTHING RETURNING event_id
    `;
    if (!claimed.length) return reply({ ok: true, notificationSent: false });

    try {
      const rows = await sql`SELECT DISTINCT token FROM fcm_tokens WHERE enabled = true`;
      const tokens = rows.map((row) => String(row.token));
      let sent = 0;
      for (let index = 0; index < tokens.length; index += 500) {
        const result = await getFirebaseMessaging().sendEachForMulticast({
          tokens: tokens.slice(index, index + 500),
          notification: {
            title: `Булер’ян · відділ №${id}`,
            body: `Вентилятор вимкнено після охолодження повітроводу до ${temp.toFixed(1)} °C.`,
          },
          data: { device_id: String(id), event: "heating_cooldown" },
        });
        sent += result.successCount;
      }
      return reply({ ok: true, notificationSent: sent > 0 });
    } catch {
      return reply({ ok: true, notificationSent: false });
    }
  } catch {
    return reply({ error: "Не вдалося записати стан опалення" }, 503);
  }
}
