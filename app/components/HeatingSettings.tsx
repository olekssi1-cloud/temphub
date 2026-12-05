"use client";

import { useEffect, useImperativeHandle, useState } from "react";
import type { Ref } from "react";

export type HeatingSave = { prepare: () => (() => Promise<void>) | false };

type Settings = {
  enabled: boolean;
  on_temp: number;
  off_temp: number;
  notify_on_stop: boolean;
  relay_state: boolean | null;
  duct_temp: number | null;
};

type Props = {
  ref: Ref<HeatingSave>;
  saving: boolean;
  deviceId: string;
  theme: { card: string; border: string; text: string; input: string };
};

export default function HeatingSettings({ deviceId, theme, ref, saving }: Props) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [on, setOn] = useState("");
  const [off, setOff] = useState("");
  const [message, setMessage] = useState("Завантаження…");
  const [original, setOriginal] = useState<Settings | null>(null);
  const [token, setToken] = useState("");

  useEffect(() => {
    const abort = new AbortController();
    fetch(`/api/heating-settings?device_id=${encodeURIComponent(deviceId)}`, { signal: abort.signal })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        return data as Settings;
      })
      .then((data) => {
        if (abort.signal.aborted) return;
        setSettings(data);
        setOriginal(data);
        setOn(String(data.on_temp));
        setOff(String(data.off_temp));
        setMessage("");
      })
      .catch(() => {
        if (!abort.signal.aborted) setMessage("Налаштування опалення недоступні.");
      });
    return () => abort.abort();
  }, [deviceId]);

  const dirty = !!settings && !!original && (
    settings.enabled !== original.enabled || settings.notify_on_stop !== original.notify_on_stop ||
    on !== String(original.on_temp) || off !== String(original.off_temp)
  );

  useImperativeHandle(ref, () => ({ prepare }));

  function prepare() {
    if (!settings || !dirty) return async () => {};
    const start = Number(on.replace(",", "."));
    const stop = Number(off.replace(",", "."));
    if (!on.trim() || !off.trim() || !Number.isFinite(start) || !Number.isFinite(stop) ||
        stop < 0 || start > 100 || start <= stop) {
      setMessage("Введи пороги від 0 до 100 °C. Пуск має бути вищим за стоп.");
      return false as const;
    }
    if (!token.trim()) {
      setMessage("Введи код доступу для змін опалення.");
      return false as const;
    }
    setMessage("");
    const snapshot = settings;
    return async () => {
      const res = await fetch("/api/heating-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token.trim()}` },
        body: JSON.stringify({
          device_id: Number(deviceId), enabled: snapshot.enabled, on_temp: start,
          off_temp: stop, notify_on_stop: snapshot.notify_on_stop,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setOriginal({ ...snapshot, on_temp: start, off_temp: stop });
      setOn(String(start));
      setOff(String(stop));
    };
  }

  return (
    <section style={{ background: theme.card, color: theme.text, border: `1px solid ${theme.border}`, borderRadius: 18, padding: 14, marginBottom: 12 }}>
      <h2 style={{ fontSize: 18, fontWeight: 900, margin: "0 0 10px" }}>🔥 Опалення · Булер’ян</h2>
      {settings && <fieldset disabled={saving} style={{ display: "grid", gap: 10, padding: 0, border: 0 }}>
        <div>Вентилятор <strong>{settings.relay_state == null ? "—" : settings.relay_state ? "ON" : "OFF"}</strong>
          {" · "}Повітровід <strong>{settings.duct_temp == null ? "—" : `${settings.duct_temp.toFixed(1)} °C`}</strong>
        </div>
        <label><input type="checkbox" checked={settings.enabled}
          onChange={(event) => setSettings({ ...settings, enabled: event.target.checked })} /> Увімкнути автоматику</label>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 10 }}>
          <label>Пуск, °C<input inputMode="decimal" value={on} onChange={(event) => setOn(event.target.value)}
            style={{ display: "block", width: "100%", padding: 8, borderRadius: 8, background: theme.input, border: `1px solid ${theme.border}` }} /></label>
          <label>Стоп, °C<input inputMode="decimal" value={off} onChange={(event) => setOff(event.target.value)}
            style={{ display: "block", width: "100%", padding: 8, borderRadius: 8, background: theme.input, border: `1px solid ${theme.border}` }} /></label>
        </div>
        <label><input type="checkbox" checked={settings.notify_on_stop}
          onChange={(event) => setSettings({ ...settings, notify_on_stop: event.target.checked })} /> Сповіщення на телефон</label>
        {dirty && <label style={{ display: "grid", gap: 4 }}>
          Код доступу до опалення
          <input type="password" autoComplete="off" value={token}
            onChange={(event) => setToken(event.target.value)}
            style={{ padding: 8, borderRadius: 8, color: theme.text, background: theme.input, border: `1px solid ${theme.border}` }} />
        </label>}
      </fieldset>}
      <div role="status">{message}</div>
    </section>
  );
}
