import dayjs from "dayjs";
import Site from "./Site";

/**
 * GitHubが自前ライブラリの、
 * {@link https://www.npmjs.com/package/@github/relative-time-element relative-time-element}
 * で処理している要素を取得します。
 * 代表例としてはissueの日時やファイルの更新日などに使われています。
 */
function relativeTimes(): Element[] {
  return [...document.getElementsByTagName("relative-time")];
}

/**
 * lang属性を設定します。
 * 書き換えは画面に変更が入るたびに何度も呼び出されるので、
 * 既に同じ値なら書き込まずに無駄な再描画を避けます。
 */
function setLang(element: HTMLElement, lang: string): void {
  if (element.getAttribute("lang") !== lang) {
    element.setAttribute("lang", lang);
  }
}

function replaceRelativeTimes(): void {
  relativeTimes().forEach((relativeTime) => {
    const lang = window.navigator.languages[0];
    if (relativeTime instanceof HTMLElement) {
      // relativeTimeの値を更新するとフォーマットも最新版に更新されるようなので、
      // 更新の必要性を伝えるために、
      // 親要素の属性だけではなくこちらの属性設定も必要です。
      setLang(relativeTime, lang);
      const pe = relativeTime.parentElement;
      if (pe instanceof HTMLElement) {
        // relativeTime自体が書き換えられるとlang属性も消えてしまうので、
        // 親属性にも設定してしまいます。
        // 現在は`closest`で取得しているため有効です。
        setLang(pe, lang);
      }
    }
  });
}

/** コミット履歴の区切りに対処します。 */
function replaceCommitTimeliner(): void {
  [...document.querySelectorAll(".TimelineItem-body > h2")].forEach(
    (commitGroupTitle) => {
      if (commitGroupTitle instanceof HTMLElement) {
        commitGroupTitle.innerText = commitGroupTitle.innerText.replace(
          /(Commits on )(\w+ \d+, \d+)/,
          (match, p1: string, p2: string) => {
            const parsed = dayjs(p2, "ll");
            if (parsed.isValid()) {
              return p1 + parsed.format("ll");
            }
            return match;
          },
        );
      }
    },
  );
}

/** milestoneの期日に対処します。 */
function replaceMilestone(): void {
  // 使えそうなclassが設定されてないのでカレンダーアイコンから日時を辿ります。
  [...document.getElementsByClassName("octicon-calendar")].forEach(
    (svgOcticonCalendar) => {
      const iconParent = svgOcticonCalendar.parentElement;
      if (iconParent instanceof HTMLElement) {
        const milestoneMetaItem = iconParent.parentElement;
        if (milestoneMetaItem instanceof HTMLElement) {
          const textNode = milestoneMetaItem.lastChild;
          if (textNode instanceof Text) {
            const text = textNode.wholeText
              .trimEnd()
              .replace(
                /(\s*Due by )(\w+ \d+, \d+)/,
                (match, p1: string, p2: string) => {
                  const parsed = dayjs(p2, "LL");
                  if (parsed.isValid()) {
                    return p1 + parsed.format("LL");
                  }
                  return match;
                },
              );
            textNode.replaceWith(document.createTextNode(text));
          }
        }
      }
    },
  );
}

/** [GitHub](https://github.com/) */
export default class GitHub extends Site {
  // eslint-disable-next-line class-methods-use-this
  replace(): void {
    replaceRelativeTimes();
    replaceCommitTimeliner();
    replaceMilestone();
  }

  init(): void {
    // GitHubのページ遷移はTurboで行われ、
    // 最初の読み込みと遷移の完了のたびに`turbo:load`が、
    // `turbo-frame`の読み込みの完了のたびに`turbo:frame-load`が発火します。
    // どちらもdocumentまで伝播します。
    // `observe`は`run`のたびに呼び直されるので、
    // 取り外す仕組みの無いイベントリスナーはここで一度だけ登録します。
    document.addEventListener("turbo:load", this.schedule);
    document.addEventListener("turbo:frame-load", this.schedule);
    super.init();
  }

  /** 書き換えを予約済みで、まだ実行されていないかどうか。 */
  private scheduled = false;

  /**
   * 次の描画の直前に書き換えを1回だけ行うように予約します。
   * ルート要素の子孫全体を監視しているので、
   * 読み込み中や画面の更新が続く間は通知が立て続けに届きます。
   * 書き換えは毎回文書全体を走査するため、
   * 通知のたびに実行せずに1回の描画につき1回にまとめます。
   * 描画の前には実行されるので、
   * 書き換える前の表示が画面に出ることはありません。
   */
  private schedule = (): void => {
    if (this.scheduled) {
      return;
    }
    this.scheduled = true;
    window.requestAnimationFrame(() => {
      this.scheduled = false;
      this.run();
    });
  };

  observe(): void {
    // GitHub固有のobserverを追加します。
    const observer = new MutationObserver(this.schedule);
    this.observers.push(observer);

    // Turboはページ遷移でbodyの中身ではなくbody要素そのものを差し替えます。
    // bodyを監視していると差し替えを検知できず、
    // 差し替えられた後は文書から切り離されて二度と通知が来なくなります。
    // そのため差し替えられることのないルート要素を監視します。
    // 遅延読み込みや再描画による深い階層への挿入も拾うために子孫全体を対象にします。
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
  }
}
