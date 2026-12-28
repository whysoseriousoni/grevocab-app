import { LocalNotifications } from '@capacitor/local-notifications';
import cfg from './config.js';
import { S, native } from './store.js';
/** Installed app: a real daily notification. Web app: a repeating calendar entry, because web pages cannot wake up by themselves. */
export async function applyReminder() {
  if (!native) return { ok: true };
  await LocalNotifications.cancel({ notifications: [{ id: 1 }] }).catch(() => {});
  if (!S.remind.on) return { ok: true };
  const p = await LocalNotifications.requestPermissions();
  if (p.display !== 'granted') return { ok: false, msg: 'Allow notifications for this app in the iPhone Settings app.' };
  const [hour, minute] = S.remind.time.split(':').map(Number);
  await LocalNotifications.schedule({ notifications: [{ id: 1, title: cfg.name, body: 'Today\u2019s words are ready. Ten cards keep your streak going.', schedule: { on: { hour, minute }, repeats: true } }] });
  return { ok: true };
}
export function calendarFile() {
  const [h, m] = S.remind.time.split(':'), d = new Date(), p = n => String(n).padStart(2, '0');
  const day = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
  const end = new Date(2000, 0, 1, +h, +m + 15);
  const t = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${cfg.name}//EN`, 'BEGIN:VEVENT', `UID:${cfg.storageKey}-daily`, `DTSTAMP:${day}T000000Z`,
    `DTSTART:${day}T${h}${m}00`, `DTEND:${day}T${p(end.getHours())}${p(end.getMinutes())}00`, 'RRULE:FREQ=DAILY', `SUMMARY:${cfg.name}: today's words`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Practise', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  return new Blob([t], { type: 'text/calendar' });
}
