import dayjs from "dayjs";

/** Wikidotの絶対日時の書式と、それに対応するdayjsの書式の組です。 */
interface AbsoluteFormat {
  /** Wikidotの`format_`クラスに現れるstrftime風の書式。 */
  wikidot: string;
  /** Wikidotのスクリプトが`wikidot`から出力する英語表記を再現するdayjsの書式。 */
  english: string;
  /** 置き換え先の地域化されたdayjsの書式。 */
  localized: string;
}

/**
 * Wikidotがシステムとして出力する絶対日時の書式です。
 * ページの作者が`[[date]]`で任意に指定した書式は、
 * 作者が選んだ粒度や文面を壊さないために対象にしません。
 */
const absoluteFormats: AbsoluteFormat[] = [
  // フォーラムの投稿日時やページの最終編集日時など
  {
    wikidot: "%e %b %Y, %H:%M",
    english: "D MMM YYYY, HH:mm",
    localized: "lll",
  },
  // 最近の更新など
  {
    wikidot: "%e %b %Y - %H:%M:%S",
    english: "D MMM YYYY - HH:mm:ss",
    localized: "ll LTS",
  },
];

/** `odate`要素のクラスに埋め込まれている情報です。 */
export interface OdateClassData {
  /** UNIX秒 */
  time: number;
  /** `%e %b %Y, %H:%M|agohover`のような書式 */
  format: string;
}

/**
 * `odate`要素のクラスの一覧から日時と書式を取り出します。
 * Wikidotは`time_<UNIX秒>`と`format_<encodeURIComponentされた書式>`というクラスに情報を埋め込みます。
 * 取り出せなかったら`undefined`を返します。
 */
export function parseOdateClass(
  classNames: Readonly<string[]>,
): OdateClassData | undefined {
  const timePrefix = "time_";
  const formatPrefix = "format_";
  const timeClass = classNames.find((c) => c.startsWith(timePrefix));
  const formatClass = classNames.find((c) => c.startsWith(formatPrefix));
  if (timeClass == null || formatClass == null) {
    return undefined;
  }
  const timeText = timeClass.slice(timePrefix.length);
  if (!/^\d+$/.test(timeText)) {
    return undefined;
  }
  try {
    return {
      time: Number(timeText),
      format: decodeURIComponent(formatClass.slice(formatPrefix.length)),
    };
  } catch (e) {
    // 壊れたパーセントエンコーディングは書式が分からないので対象外にします。
    if (e instanceof URIError) {
      return undefined;
    }
    throw e;
  }
}

/**
 * Wikidotのスクリプトが書き出した`odate`要素の文字列のうち、
 * 英語表記の絶対日時の部分だけを地域化した表記に置き換えます。
 *
 * `(3 days ago)`のような相対表示は絶対日時ではないのでそのまま残します。
 * 置き換える部分が無い場合は受け取った文字列をそのまま返します。
 * サーバが出力した直後でWikidotのスクリプトがまだ書き換えていない文字列や、
 * 既に置き換えた後の文字列がこれに当たるので、何度呼び出しても結果は変わりません。
 */
export function localizeOdate(text: string, data: OdateClassData): string {
  const absoluteFormat = absoluteFormats.find((f) =>
    data.format.includes(f.wikidot),
  );
  if (absoluteFormat == null) {
    return text;
  }
  const parsed = dayjs.unix(data.time);
  if (!parsed.isValid()) {
    return text;
  }
  // Wikidotのスクリプトは地域設定に関わらず英語の月名で出力します。
  const english = parsed.locale("en").format(absoluteFormat.english);
  const localized = parsed.format(absoluteFormat.localized);
  // 地域化した表記が英語表記を含む場合は、置き換えるたびに文字列が伸びてしまうので何もしません。
  if (localized.includes(english)) {
    return text;
  }
  return text.replace(english, () => localized);
}
