/**
 * @file ブラウザ標準の`Intl.DateTimeFormat`を使った日時の書式化と、文字列からの日時の読み取りを行います。
 * 地域ごとのデータはブラウザが持っているものを使うので、拡張機能に同梱する必要がありません。
 */

/**
 * 日時の書式の種類です。
 * - `ll`: 年月日。月名は短縮形。 e.g. `Dec 11, 2026`, `2026年12月11日`
 * - `LL`: 年月日。月名は省略しない形。 e.g. `December 11, 2026`, `2026年12月11日`
 * - `lll`: 年月日と時刻。月名は短縮形。 e.g. `Dec 11, 2026, 10:15 AM`, `2026年12月11日 10:15`
 * - `llll`: 曜日と年月日と時刻。曜日と月名は短縮形。 e.g. `Fri, Dec 11, 2026, 10:15 AM`, `2026年12月11日(金) 10:15`
 * - `LLLL`: 曜日と年月日と時刻。曜日と月名は省略しない形。 e.g. `Friday, December 11, 2026 at 10:15 AM`, `2026年12月11日金曜日 10:15`
 */
export type DateTimeFormat = "ll" | "LL" | "lll" | "llll" | "LLLL";

/**
 * 書式の種類と`Intl.DateTimeFormat`のオプションの対応表です。
 * `dateStyle`は日本語で`2026/12/11`のような数字だけの表記になることがあり、
 * 曜日との併用もできないので、成分を個別に指定しています。
 * `hour`は時刻を含むことの目印で、実際の値は`getHourOption`で地域に合わせて決めます。
 */
const formatOptions: Readonly<
  Record<DateTimeFormat, Intl.DateTimeFormatOptions>
> = {
  ll: { year: "numeric", month: "short", day: "numeric" },
  LL: { year: "numeric", month: "long", day: "numeric" },
  lll: {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  },
  llll: {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  },
  LLLL: {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  },
};

/**
 * 時を2桁に揃えるかどうかを、その地域の標準の時刻の表記に合わせて決めます。
 * 成分で`hour: "numeric"`を指定すると、
 * ドイツ語や中国語のように`09:05`と書くのが標準の地域でも`9:05`になってしまいます。
 * 逆に`hour: "2-digit"`に固定すると、
 * 日本語や英語のように`9:05`と書くのが標準の地域でも`09:05`になってしまいます。
 */
function getHourOption(locales: string[]): "numeric" | "2-digit" {
  const hour = new Intl.DateTimeFormat(locales, { timeStyle: "short" })
    .formatToParts(new Date(2000, 0, 1, 1))
    .find((part) => part.type === "hour");
  return hour != null && hour.value.length >= 2 ? "2-digit" : "numeric";
}

/** `Intl.DateTimeFormat`の生成は重いので書式ごとに使い回します。 */
const formatters = new Map<DateTimeFormat, Intl.DateTimeFormat>();

function getFormatter(format: DateTimeFormat): Intl.DateTimeFormat {
  const cached = formatters.get(format);
  if (cached != null) {
    return cached;
  }
  // ブラウザの言語設定を優先順位ごと渡して、対応している地域の選択はブラウザに任せます。
  const locales = [...window.navigator.languages];
  const options = formatOptions[format];
  const formatter = new Intl.DateTimeFormat(
    locales,
    options.hour == null
      ? options
      : { ...options, hour: getHourOption(locales) },
  );
  formatters.set(format, formatter);
  return formatter;
}

/** 日時をブラウザの言語設定に合わせた表記の文字列にします。 */
export function formatDateTime(date: Date, format: DateTimeFormat): string {
  return getFormatter(format).format(date);
}

/**
 * 文字列を日時として読み取ります。
 * 日時として読み取れなかったら`undefined`を返します。
 */
export function parseDateTime(text: string): Date | undefined {
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? undefined : date;
}
