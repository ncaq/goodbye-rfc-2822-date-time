/**
 * GOG.comが表示言語として提供している言語。
 * 日付はAngularの`date`フィルタ(`MMMM yyyy`)で描画されるので、
 * 月名はこれらの言語のどれかになります。
 */
const gogLanguages = ["de", "en", "pl", "fr", "ru", "zh-Hans", "es"] as const;

/** 1月から12月までの月の番号(0始まり)。 */
const monthIndexes = [...Array(12).keys()];

/** 月名の照合は大文字小文字を区別しません。 */
function normalize(name: string): string {
  return name.toLowerCase();
}

/** 正規表現の中でそのままの文字として扱えるようにします。 */
function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * ある言語の月名と月の番号(0始まり)の組を全て求めます。
 * ポーランド語やロシア語は単独で書く時と日付の中で書く時で月名の形が変わり、
 * GOG.comが表示するのは日付の中の形(grudnia, декабря)なので両方を集めます。
 */
function monthNames(language: string): [string, number][] {
  const standalone = new Intl.DateTimeFormat(language, {
    month: "long",
    timeZone: "UTC",
  });
  const inDate = new Intl.DateTimeFormat(language, {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  return monthIndexes.flatMap((month) => {
    const date = new Date(Date.UTC(2018, month, 1));
    return [
      standalone.format(date),
      ...inDate
        .formatToParts(date)
        .filter((part) => part.type === "month")
        .map((part) => part.value),
    ]
      .filter(
        // 中国語は日付の中だと月が数字だけになるので、数字を含むものは月名として扱いません。
        (name) => !/\d/.test(name),
      )
      .map((name): [string, number] => [normalize(name), month]);
  });
}

/**
 * 文章の中の月名と年の並びを、指定した地域の年月の表記に書き換える関数を作ります。
 * 月名と年の並びが無い文章はそのまま返します。
 *
 * 月名の表を作るには言語ごとに`Intl.DateTimeFormat`を生成する必要があります。
 * コンテンツスクリプトはGOG.com以外のページでも読み込まれるので、
 * モジュールの読み込み時ではなく、この関数が呼ばれた時に表を作ります。
 */
export function createMonthYearReplacer(
  locales: readonly string[],
): (text: string) => string {
  /** 月名から月の番号(0始まり)への表。 */
  const monthByName: ReadonlyMap<string, number> = new Map(
    gogLanguages.flatMap(monthNames),
  );
  // `December 2018`のような月名と年の並び。
  // 中国語の十二月と十月のように前方が重なる月名があるので、長い月名から先に照合します。
  // 年は4桁ちょうどの数字だけを対象にします。
  const monthYearPattern = new RegExp(
    `(${[...monthByName.keys()]
      .sort((a, b) => b.length - a.length)
      .map(escapeRegExp)
      .join("|")})\\s+(\\d{4})(?!\\d)`,
    "giu",
  );
  // 年月だけの値なのでUTCで組み立ててUTCで書式化します。
  // 閲覧者のタイムゾーンで書式化すると、UTCより西側では前の月にずれてしまいます。
  const formatter = new Intl.DateTimeFormat([...locales], {
    year: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  return (text) =>
    text.replace(monthYearPattern, (matched: string, name: string, year) => {
      const month = monthByName.get(normalize(name));
      if (month == null) {
        throw new Error(
          `goodbye-rfc-2822-date-time: unknown month name: ${name}`,
        );
      }
      return formatter.format(new Date(Date.UTC(Number(year), month, 1)));
    });
}
