// 1回の実行で外へ出せる通信の数と時間を数える（無料プランは50件。やり直し・リダイレクトの1回も1件）
// 足りなくなったら例外 "budget" を出し、呼ぶ側はそのメモを KV に残して次の定期処理に回す

/** 1回の実行で外へ出せる通信の数（Workers の無料プラン） */
export const SUBREQUESTS = 50;

export type Take = () => boolean;

export class Budget {
  /**
   * @param left 使ってよい数
   * @param deadline この時刻（ms）を過ぎたら新しい通信を始めない
   * @param parent 親の枠。子が使うと親も減る
   * @param reserve 親に必ず残す数（子はこれを使えない）
   */
  constructor(
    private left = SUBREQUESTS,
    private readonly deadline = Number.POSITIVE_INFINITY,
    private readonly parent?: Budget,
    private readonly reserve = 0,
  ) {}

  get remaining(): number {
    if (Date.now() > this.deadline) return 0;
    const fromParent = this.parent ? this.parent.remaining - this.reserve : Number.POSITIVE_INFINITY;
    return Math.max(0, Math.min(this.left, fromParent));
  }

  /** 1件使う。もう無ければ false */
  readonly take: Take = () => {
    if (this.remaining <= 0) return false;
    this.left--;
    this.parent?.take();
    return true;
  };

  /** 子の枠: 最大 max 件まで、かつこの枠に reserve 件を必ず残す（保存が返信・知らせの分まで使わないように） */
  part(max: number, reserve: number): Budget {
    return new Budget(max, this.deadline, this, reserve);
  }
}

export const OUT_OF_BUDGET = "budget";

export const isOutOfBudget = (err: unknown): boolean => err instanceof Error && err.message === OUT_OF_BUDGET;
