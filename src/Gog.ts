import Site from "./Site";
import { createMonthYearReplacer } from "./gogMonthYear";

/**
 * 年月が表示される要素。
 * `User since December 2018`や`Friends since January 2020`のような文章が入っています。
 */
const containerSelector =
  ".prof-user-bio__since, .community-buttons__info--friends";

/** ノードが年月の表示される要素そのものか、その内側にあるかを調べます。 */
function isInsideContainer(node: Node): boolean {
  const element = node instanceof Element ? node : node.parentElement;
  return element?.closest(containerSelector) != null;
}

/** ノードが年月の表示される要素そのものか、その要素を含んでいるかを調べます。 */
function hasContainer(node: Node): boolean {
  return (
    node instanceof Element &&
    (node.matches(containerSelector) ||
      node.querySelector(containerSelector) != null)
  );
}

/** [GOG.com](https://www.gog.com/) のユーザページ */
export default class Gog extends Site {
  private readonly replaceMonthYear = createMonthYearReplacer(
    window.navigator.languages,
  );

  /**
   * 書き換えた文字ノードと書き換えた後の文章。
   * 閲覧者の地域によっては書き換えた後の文章にも月名と年の並びが残るので、
   * 自分で書き換えた文章をもう一度書き換えないために覚えておきます。
   * サイト側が文章を書き戻した場合は内容が変わるので再び書き換えの対象になります。
   */
  private readonly replaced = new WeakMap<Text, string>();

  replace(): void {
    document.querySelectorAll(containerSelector).forEach((container) => {
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node != null) {
        if (node instanceof Text && this.replaced.get(node) !== node.data) {
          const text = this.replaceMonthYear(node.data);
          if (text !== node.data) {
            node.data = text;
            this.replaced.set(node, text);
          }
        }
        node = walker.nextNode();
      }
    });
  }

  observe(): void {
    // Angularが読み込みの後に文章を描画するので変更を監視します。
    // 年月が表示される要素だけを監視すると要素ごと差し替えられた時に追従できないので、
    // 全体を監視して関係のある変更だけに反応します。
    // 変更された場所が年月の表示される要素の祖先であるだけでは反応しません。
    // `body`の直下への追加のような無関係な変更でも毎回書き換えが走ってしまうからです。
    const observer = new MutationObserver((mutations): void => {
      if (
        mutations.some(
          (mutation) =>
            isInsideContainer(mutation.target) ||
            [...mutation.addedNodes].some(hasContainer),
        )
      ) {
        this.run();
      }
    });
    this.observers.push(observer);
    observer.observe(document.body, {
      characterData: true,
      childList: true,
      subtree: true,
    });
  }
}
