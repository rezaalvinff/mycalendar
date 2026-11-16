const TZ = "Asia/Jakarta";

const timeFormat = new Intl.DateTimeFormat("id-ID", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const dateKeyFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function formatTime(date: Date): string {
  return timeFormat.format(date).replace(".", ":");
}

/** YYYY-MM-DD dalam zona Asia/Jakarta */
export function dateKey(date: Date): string {
  return dateKeyFormat.format(date);
}

export interface ReminderMessageInput {
  taskId: string;
  title: string;
  startAt: string;
  allDay: boolean;
  offsetMinutes: number;
}

export interface NotificationPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
}

export function buildReminderMessage(input: ReminderMessageInput): NotificationPayload {
  const start = new Date(input.startAt);
  const time = formatTime(start);
  let body: string;

  if (input.allDay) {
    body = input.offsetMinutes >= 1440 ? "Jadwal besok" : "Jadwal hari ini";
  } else {
    switch (input.offsetMinutes) {
      case 0:
        body = `Dimulai sekarang · ${time}`;
        break;
      case 60:
        body = `Dimulai dalam 1 jam · ${time}`;
        break;
      case 1440:
        body = `Besok pukul ${time}`;
        break;
      default:
        body = `Dimulai dalam ${input.offsetMinutes} menit · ${time}`;
    }
  }

  return {
    title: input.title,
    body,
    url: `/today?d=${dateKey(start)}&task=${input.taskId}`,
    tag: `task-${input.taskId}`,
  };
}
