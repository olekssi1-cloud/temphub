import { NextRequest, NextResponse } from "next/server";
import { readSensorHistory } from "@/lib/sensor-history";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function getRangeToInterval(range: string) {
  switch (range) {
    case "12h":
      return "12 hours";
    case "1d":
      return "1 day";
    case "3d":
      return "3 days";

    // старі варіанти залишаємо, щоб нічого не зламати
    case "1h":
      return "1 hour";
    case "10h":
      return "10 hours";
    case "24h":
      return "24 hours";

    default:
      return "12 hours";
  }
}

function makeJson(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const range = searchParams.get("range") || "12h";

    const sensorId =
      searchParams.get("sensorId") ||
      searchParams.get("device_id") ||
      searchParams.get("deviceId") ||
      "1";

    const intervalValue = getRangeToInterval(range);
    const deviceId = String(sensorId).trim();

    if (!deviceId) {
      return makeJson({ ok: false, error: "Invalid device id" }, 400);
    }

    /*
      ВАЖЛИВО:
      Головна сторінка бере актуальну температуру з temperature_logs.
      Тому графік також бере температуру з temperature_logs.
      Вологість і двигун підтягуються з найближчого запису sensor_history.
    */
    const data = await readSensorHistory(deviceId, intervalValue, true);
    return makeJson(data);
  } catch (error) {
    return makeJson(
      {
        ok: false,
        error: String(error),
      },
      500
    );
  }
}
