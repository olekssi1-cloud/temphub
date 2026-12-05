"use client";

import { useEffect, useState } from "react";

type Settings = {
  enabled: boolean;
  on_temp: number;
  off_temp: number;
  notify_on_stop: boolean;
  relay_state: boolean | null;
  duct_temp: number | null;
};

type Props = {
  deviceId: string;
  theme: { card: string; border: string; text: string; input: string };
};

export default function HeatingSettings({ deviceId, theme }: Props) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [on, setOn] = useState("");
  const [off, setOff] = useState("");
  const [message, setMessage] = useState("Завантаження…");
  const [saving, setSaving] = useState(false);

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
        setOn(String(data.on_temp));
        setOff(String(data.off_temp));
        setMessage("");
      })
      .catch(() => {
        if (!abort.signal.aborted) setMessage("Налаштування опалення недоступні.");
      });
    return () => abort.abort();
  }, [deviceId]);

  async function save() {
    if (!settings || saving) return;
    const start = Number(on.replace(",", "."));
    const stop = Number(off.replace(",", "."));
    if (!on.trim() || !off.trim() || !Number.isFinite(start) || !Number.isFinite(stop) ||
        stop < 0 || start > 100 || start <= stop) {
      setMessage("Введи пороги від 0 до 100 °C. Пуск має бути вищим за стоп.");
      return;
    }
    const token = window.prompt("Код доступу до налаштувань опалення");
    if (!token) return;
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch("/api/heating-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          device_id: Number(deviceId), enabled: settings.enabled, on_temp: start,
          off_temp: stop, notify_on_stop: settings.notify_on_stop,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessage("Збережено на сайті.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Помилка збереження");
    } finally {
      setSaving(false);
    }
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
        <button type="button" onClick={save} style={{ justifySelf: "start", borderRadius: 8, padding: "8px 12px", background: "#15803d", color: "white", fontWeight: 700 }}>
          {saving ? "Збереження…" : "Зберегти опалення"}
        </button>
      </fieldset>}
      <div role="status">{message}</div>
    </section>
  );
}
