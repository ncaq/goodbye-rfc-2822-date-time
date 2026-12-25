import Site from "./Site";
import { localizeOdate, parseOdateClass } from "./localizeOdate";

/** Wikidotが日時を出力する要素のセレクタです。 */
const odateSelector = "span.odate";

/** 変更が`odate`要素に関わるものかを判定します。 */
function isOdateMutation(mutation: MutationRecord): boolean {
  // Wikidotのスクリプトによる`odate`要素の中身の書き換え
  if (
    mutation.target instanceof Element &&
    mutation.target.closest(odateSelector) != null
  ) {
    return true;
  }
  // 非同期の読み込みなどによる`odate`要素を含む内容の追加
  return [...mutation.addedNodes].some(
    (node) =>
      node instanceof Element &&
      (node.matches(odateSelector) ||
        node.querySelector(odateSelector) != null),
  );
}

/** [Wikidot](https://www.wikidot.com/) */
export default class Wikidot extends Site {
  // eslint-disable-next-line class-methods-use-this
  replace(): void {
    [...document.querySelectorAll(odateSelector)].forEach((odate) => {
      const data = parseOdateClass([...odate.classList]);
      const text = odate.textContent;
      if (data == null || text == null) {
        return;
      }
      const localized = localizeOdate(text, data);
      if (localized !== text) {
        odate.textContent = localized;
      }
    });
  }

  observe(): void {
    // Wikidotのスクリプトは`odate`要素を英語表記のローカル時刻に書き換えます。
    // その書き換えと、フォーラムなどで非同期に追加される内容に追従します。
    // 日時にマウスを乗せた時のツールチップなど無関係な変更は頻繁に起きるので無視します。
    const observer = new MutationObserver((mutations): void => {
      if (mutations.some(isOdateMutation)) {
        this.run();
      }
    });
    this.observers.push(observer);
    observer.observe(document.body, { childList: true, subtree: true });
  }
}
