import Site from "./Site";
import { formatDateTime, parseDateTime } from "./format";

/** [Hot Questions - Stack Exchange](https://stackexchange.com/) */
export default class StackExchange extends Site {
  // eslint-disable-next-line class-methods-use-this
  replace(): void {
    // エントリーの投稿日時
    [...document.querySelectorAll(".relativetime")].forEach((relativeTime) => {
      if (relativeTime instanceof HTMLElement) {
        const title = relativeTime.getAttribute("title");
        if (title == null) {
          return;
        }
        const parsed = parseDateTime(title);
        if (parsed != null) {
          relativeTime.innerText = formatDateTime(parsed, "lll");
        }
      }
    });
    // コメントの投稿日時
    [...document.querySelectorAll(".relativetime-clean")].forEach(
      (relativeTime) => {
        if (relativeTime instanceof HTMLElement) {
          const t = relativeTime.getAttribute("title")?.match(/.+Z/)?.[0];
          if (t == null) {
            return;
          }
          const parsed = parseDateTime(t);
          if (parsed != null) {
            relativeTime.innerText = formatDateTime(parsed, "lll");
          }
        }
      },
    );
  }

  // eslint-disable-next-line class-methods-use-this
  observe(): void {
    // do nothing
  }
}
