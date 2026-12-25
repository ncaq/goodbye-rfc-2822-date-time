import dayjs, { Dayjs } from "dayjs";
import Site from "./Site";

const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** `Dec 23, 2016`や、今年の記事のカードで使われる年なしの`Dec 2`。 */
const absolutePattern = new RegExp(
  `^(${months.join("|")}) (\\d{1,2})(?:, (\\d{4}))?$`,
);
/** 記事のバイラインで使われる`1 day ago`のような表記。 */
const relativeLongPattern = /^(\d+) (minute|hour|day)s? ago$/;
/** 記事のカードで使われる`1d ago`のような表記。 */
const relativeShortPattern = /^(\d+)([mhd]) ago$/;
const justNowPattern = /^Just now$/;

/** Mediumの表記に現れる単位から`Intl.RelativeTimeFormat`の単位への対応。 */
const units: Record<string, "minute" | "hour" | "day" | undefined> = {
  minute: "minute",
  hour: "hour",
  day: "day",
  m: "minute",
  h: "hour",
  d: "day",
};

/** 月と日が暦に存在しない組み合わせなら`undefined`を返します。 */
function toDate(year: number, month: number, day: number): Dayjs | undefined {
  // dayjsのグローバル地域設定は英語とは限らないので、
  // 英語の月名を含む文字列をdayjsに解釈させずに数値から組み立てます。
  const date = dayjs(new Date(year, month, day));
  // `Feb 30`のような存在しない日付は翌月に繰り上がるので弾きます。
  return date.month() === month && date.date() === day ? date : undefined;
}

function convertAbsolute(
  monthName: string,
  dayText: string,
  yearText: string | undefined,
  now: Dayjs,
): string | undefined {
  const month = months.indexOf(monthName);
  const day = Number(dayText);
  if (yearText != null) {
    return toDate(Number(yearText), month, day)?.format("ll");
  }
  // 年が書かれていないのは今年の記事です。
  // ただし年が明けた直後に前年末の記事が年なしのまま残っていると未来の日付になるので、
  // その場合は前年の日付として扱います。
  const thisYear = toDate(now.year(), month, day);
  if (thisYear != null && !thisYear.isAfter(now.add(1, "day"))) {
    return thisYear.format("ll");
  }
  return toDate(now.year() - 1, month, day)?.format("ll");
}

/**
 * 区切り文字を含まない1つの断片が日時そのものであれば母国語の表記にします。
 * 日時でなければ`undefined`を返します。
 */
function convertSegment(
  segment: string,
  now: Dayjs,
  languages: readonly string[],
): string | undefined {
  const absolute = segment.match(absolutePattern);
  if (absolute != null) {
    return convertAbsolute(absolute[1], absolute[2], absolute[3], now);
  }

  // 相対表記は経過時間を丸めたものなので、絶対日時には戻せません。
  // 相対表記のまま母国語にします。
  // dayjsのrelativeTimeは45分を1時間に丸めるなど数値を変えてしまうので、
  // Mediumが出した数値と単位をそのまま保てるIntlを使います。
  const relative =
    segment.match(relativeLongPattern) ?? segment.match(relativeShortPattern);
  const unit = relative == null ? undefined : units[relative[2]];
  if (relative != null && unit != null) {
    return new Intl.RelativeTimeFormat([...languages], {
      numeric: "always",
    }).format(-Number(relative[1]), unit);
  }

  if (justNowPattern.test(segment)) {
    return new Intl.RelativeTimeFormat([...languages], {
      numeric: "auto",
    }).format(0, "second");
  }

  return undefined;
}

/**
 * テキストノードの文字列に含まれる日時を母国語の表記にします。
 *
 * 記事の本文にある`3 days ago`や`Dec 7`のような言及を書き換えないように、
 * 文中の部分一致は探しません。
 * `4 min read · Dec 23, 2016`のように`·`で区切られた断片の、
 * 全体が日時そのものである場合だけを書き換えます。
 */
export function convertText(
  text: string,
  now: Dayjs,
  languages: readonly string[],
): string {
  return text
    .split("·")
    .map((segment) => {
      const trimmed = segment.trim();
      const converted = convertSegment(trimmed, now, languages);
      if (converted == null) {
        return segment;
      }
      // 前後の空白は元のまま残します。
      const start = segment.indexOf(trimmed);
      return (
        segment.slice(0, start) +
        converted +
        segment.slice(start + trimmed.length)
      );
    })
    .join("·");
}

/** [Medium](https://medium.com/) */
export default class Medium extends Site {
  // eslint-disable-next-line class-methods-use-this
  replace(): void {
    const now = dayjs();
    const { languages } = window.navigator;
    // Mediumは日時を`time`要素にせず、素のテキストとして出力しています。
    // classも安定していないので、
    // 記事のバイラインと一覧のカードの両方を含む`article`要素のテキストノードを調べます。
    [...document.getElementsByTagName("article")].forEach((article) => {
      const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
      const textNodes: Text[] = [];
      for (
        let node = walker.nextNode();
        node != null;
        node = walker.nextNode()
      ) {
        if (node instanceof Text) {
          textNodes.push(node);
        }
      }
      textNodes.forEach((textNode) => {
        // 記事やコメントの編集欄にある文字列は利用者が書いている内容そのものなので、
        // 書き換えると保存される内容まで変わってしまいます。
        if (textNode.parentElement?.isContentEditable === true) {
          return;
        }
        const converted = convertText(textNode.data, now, languages);
        if (converted !== textNode.data) {
          textNode.data = converted;
        }
      });
    });
  }

  observe(): void {
    // MediumはSPAなので、ページ遷移や一覧の追加読み込みで日時が後から現れます。
    // 変更は細かく大量に発生するので、落ち着いてからまとめて書き換えます。
    let timer: number | undefined;
    const observer = new MutationObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(this.run, 500);
    });
    this.observers.push(observer);

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      // テキストノードの中身だけが書き換えられた場合も拾います。
      characterData: true,
    });
  }
}
