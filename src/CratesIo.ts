import dayjs from "dayjs";
import Site from "./Site";

/**
 * crates.ioが相対時刻の表示に使っている、
 * {@link https://date-fns.org/docs/formatDistanceToNow date-fnsのformatDistanceToNow}
 * が英語で出力する形です。
 * `about 2 months ago`や`12 days ago`や`less than a minute ago`や`in over 1 year`などに一致します。
 */
const relativeTimePattern =
  /^(?:in )?(?:(?:about|over|almost|less than) )?(?:half )?(?:a|\d+) (?:second|minute|hour|day|month|year)s?(?: ago)?$/;

/** 前後の空白を除いた文字列が英語の相対時刻であるかを判定します。 */
function isRelativeTime(text: string): boolean {
  return relativeTimePattern.test(text.trim());
}

/** 要素の配下にあるテキストノードを文書順に全て取得します。 */
function textNodes(root: Node): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode() != null) {
    if (walker.currentNode instanceof Text) {
      nodes.push(walker.currentNode);
    }
  }
  return nodes;
}

/**
 * バージョン一覧の各行、クレートページのサイドバー、検索結果などの相対時刻に対処します。
 * 表示は英語の相対時刻ですが`datetime`属性にISO 8601の絶対時刻が入っているので、
 * 表示テキストは解釈せずに属性から変換します。
 */
function replaceTimes(): void {
  [...document.querySelectorAll("time[datetime]")].forEach((time) => {
    const parsed = dayjs(time.getAttribute("datetime"));
    if (!parsed.isValid()) {
      return;
    }
    // 相対時刻のテキストは画面によって`time`の直下にも内側の`span`の中にもあります。
    // アイコンやスクリーンリーダー向けの文言やツールチップの要素を壊さないように、
    // 相対時刻の形をしたテキストノードだけを書き換えます。
    // 書き換えた後は相対時刻の形ではなくなるので、何度呼び出されても結果は変わりません。
    const textNode = textNodes(time).find((node) => isRelativeTime(node.data));
    if (textNode == null) {
      return;
    }
    // `lll`のような小文字の書式は、
    // dayjsの英語のロケールが`formats`を持たないため英語では例外になるので`LLL`を使います。
    textNode.data = textNode.data.replace(
      textNode.data.trim(),
      parsed.format("LLL"),
    );
  });
}

/**
 * バージョン一覧のヘッダー行の`versions since November 21st, 2014`に対処します。
 * ここは`time`要素ではなく文の中に日付が埋まっています。
 */
function replacePageDescription(): void {
  // ソースにある`data-test-page-description`属性は本番のビルドでは取り除かれるのでclassで探します。
  [...document.querySelectorAll(".page-description")].forEach(
    (pageDescription) => {
      textNodes(pageDescription).forEach((textNode) => {
        const replaced = textNode.data.replace(
          // 序数の接尾辞が付いたままだとパースできないので、接尾辞を除いて取り出します。
          // 書き換えた後は接尾辞が無くなるので、何度呼び出されても結果は変わりません。
          /([A-Z][a-z]+ \d{1,2})(?:st|nd|rd|th)(, \d{4})/,
          (match, p1: string, p2: string) => {
            const parsed = dayjs(p1 + p2);
            if (parsed.isValid()) {
              return parsed.format("LL");
            }
            return match;
          },
        );
        if (replaced !== textNode.data) {
          // eslint-disable-next-line no-param-reassign
          textNode.data = replaced;
        }
      });
    },
  );
}

/** [crates.io: Rust Package Registry](https://crates.io/) */
export default class CratesIo extends Site {
  // eslint-disable-next-line class-methods-use-this
  replace(): void {
    replaceTimes();
    replacePageDescription();
  }

  observe(): void {
    const observer = new MutationObserver((): void => {
      this.run();
    });
    this.observers.push(observer);

    // crates.ioはSPAなので、
    // 画面遷移やLoad Moreによる追加読み込みで要素が増えるのを監視します。
    // 再描画でテキストだけが書き戻される場合にも対応するために文字列の変更も監視します。
    // `run`は書き換えの前に監視を止めるので、自身の書き換えで再度呼び出されることはありません。
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }
}
