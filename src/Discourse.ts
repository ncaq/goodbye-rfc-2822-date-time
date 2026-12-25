import dayjs from "dayjs";
import Site from "./Site";

/**
 * Discourseが相対表示や省略表示にしている日時の要素を書き換えます。
 * 投稿日時やトピック一覧の日時などは全て`span.relative-date`で、
 * `data-time`にエポックミリ秒が入っています。
 */
function replaceRelativeDates(): void {
  [...document.querySelectorAll("span.relative-date")].forEach(
    (relativeDate) => {
      if (!(relativeDate instanceof HTMLElement)) {
        return;
      }
      const { time } = relativeDate.dataset;
      // 空文字列は`Number`で0になってしまうので弾きます。
      if (time == null || time === "") {
        return;
      }
      const parsed = dayjs(Number(time));
      if (!parsed.isValid()) {
        return;
      }
      // 要素を差し替えたりclassを外したりすると、
      // Discourseのスタイルや再描画を壊してしまうので、
      // 要素はそのままにして中身だけを書き換えます。
      const text = parsed.format("lll");
      if (relativeDate.textContent !== text) {
        relativeDate.textContent = text;
      }
      // titleにはサイトの地域設定での日時が入っています。
      // トピック一覧のようにtitleを持たない要素には追加しません。
      if (relativeDate.hasAttribute("title")) {
        const title = parsed.format("LLLL");
        if (relativeDate.title !== title) {
          relativeDate.title = title;
        }
      }
    },
  );
}

/** [Discourse](https://www.discourse.org/) */
export default class Discourse extends Site {
  // eslint-disable-next-line class-methods-use-this
  replace(): void {
    replaceRelativeDates();
  }

  observe(): void {
    const observer = new MutationObserver((): void => {
      this.run();
    });
    this.observers.push(observer);

    // DiscourseはSPAなのでページ遷移や追加読み込みで日時の要素が増えます。
    // ヘッダのメニューやユーザカードにも日時が出るのでbody以下全部を監視します。
    // またDiscourseは60秒ごとに`.relative-date`の中身を`data-time`から書き戻すので、
    // 書き戻されたことを検知して再度書き換えるためにも子孫の監視が必要です。
    observer.observe(document.body, { childList: true, subtree: true });
  }
}
