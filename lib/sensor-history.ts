import { sql } from "./db";

export async function readSensorHistory(deviceId: string, intervalValue: string, includeHeating = false) {
  const rows = await sql`
    SELECT
      tl.temp AS temp,
      tl.created_at AS created_at,
      sh.humidity AS humidity,
      sh.rpm AS rpm,
      sh.mode AS mode
    FROM temperature_logs tl
    LEFT JOIN LATERAL (
      SELECT
        humidity,
        rpm,
        mode,
        created_at
      FROM sensor_history sh
      WHERE CAST(sh.device_id AS TEXT) = ${deviceId}
        AND sh.created_at >= tl.created_at - INTERVAL '2 minutes'
        AND sh.created_at <= tl.created_at + INTERVAL '2 minutes'
      ORDER BY ABS(EXTRACT(EPOCH FROM (sh.created_at - tl.created_at))) ASC
      LIMIT 1
    ) sh ON true
    WHERE CAST(tl.device_id AS TEXT) = ${deviceId}
      AND tl.created_at >= NOW() - CAST(${intervalValue} AS interval)
    ORDER BY tl.created_at ASC
  `;

  // Якщо temperature_logs порожня — fallback на стару sensor_history
  const fallbackRows =
    rows.length > 0
      ? []
      : await sql`
          SELECT
            temp,
            humidity,
            rpm,
            mode,
            created_at
          FROM sensor_history
          WHERE CAST(device_id AS TEXT) = ${deviceId}
            AND created_at >= NOW() - CAST(${intervalValue} AS interval)
          ORDER BY created_at ASC
        `;

  const sourceRows = rows.length > 0 ? rows : fallbackRows;

  const heatingSamples = includeHeating && sourceRows.length
    ? (await sql`
        SELECT duct_temp, recorded_at FROM heating_temperature_logs
        WHERE device_id = CASE WHEN ${deviceId} ~ '^[1-9][0-9]{0,8}$' THEN CAST(${deviceId} AS integer) END
          AND recorded_at >= NOW() - CAST(${intervalValue} AS interval) - INTERVAL '45 seconds'
        ORDER BY recorded_at
      `).map((row) => ({
        time: new Date(row.recorded_at).getTime(),
        temp: row.duct_temp === null ? null : Number(row.duct_temp),
      }))
    : [];
  let heatingIndex = 0;

  return sourceRows.map((row: any) => {
    const mode = row.mode === "manual" ? "manual" : "auto";

    const rpm =
      row.rpm === null || row.rpm === undefined ? null : Number(row.rpm);

    const time = new Date(row.created_at);
    while (heatingIndex + 1 < heatingSamples.length &&
        heatingSamples[heatingIndex + 1].time <= time.getTime()) {
      heatingIndex++;
    }
    const before = heatingSamples[heatingIndex];
    const after = heatingSamples[heatingIndex + 1];
    const closest = after && Math.abs(after.time - time.getTime()) < Math.abs(before.time - time.getTime())
      ? after
      : before;
    const ductTemp = closest && Math.abs(closest.time - time.getTime()) <= 45_000
      ? closest.temp
      : null;

    return {
      ...(includeHeating ? { ductTemp } : {}),
      temp:
        row.temp === null || row.temp === undefined
          ? null
          : Number(row.temp),

      humidity:
        row.humidity === null || row.humidity === undefined
          ? null
          : Number(row.humidity),

      rpm,

      mode,

      motorGraph: mode === "manual" ? 10 : rpm,

      time: time.toISOString(),
    };
  });

}
