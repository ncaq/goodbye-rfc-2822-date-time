import dayjs from "dayjs";
import Site from "./Site";

/**
 * [phpBB](https://www.phpbb.com/)
 *
 * phpBB 3.2以降の標準スタイル(prosilver)は、
 * 日時を`<time datetime="RFC 3339">表示用の日時</time>`の形で出力します。
 * 表示用の日時は掲示板や閲覧者の設定で書式も言語も変わるので、
 * `datetime`属性だけを読みます。
 */
export default class PhpBB extends Site {
  // eslint-disable-next-line class-methods-use-this
  replace(): void {
    [...document.querySelectorAll("time[datetime]")].forEach((time) => {
      const dateTime = time.getAttribute("datetime");
      if (dateTime == null) {
        return;
      }
      const parsed = dayjs(dateTime);
      // `datetime`属性は書き換えないので、何度呼び出されても同じ結果になります。
      if (parsed.isValid()) {
        // eslint-disable-next-line no-param-reassign
        time.textContent = parsed.format("lll");
      }
    });
  }

  // eslint-disable-next-line class-methods-use-this
  observe(): void {
    // do nothing
  }
}
