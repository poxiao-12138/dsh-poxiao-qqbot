export declare function logProactiveWake(event: string): void;
export declare const PROACTIVE_WAKE_SOURCE = "im-qqbot.proactive-wake";
declare module '@deepseek-ai/dsh-llm' {
    interface MessageSourceMap {
        [PROACTIVE_WAKE_SOURCE]: {
            kind: typeof PROACTIVE_WAKE_SOURCE;
            form: 'notice';
            summary: string;
        };
    }
}
export declare const PROACTIVE_WAKE_PROMPT = "\u8FD9\u662F\u4E00\u6B21\u5B9A\u65F6\u4E3B\u52A8\u8054\u7CFB\uFF0C\u5BF9\u65B9\u6709\u4E00\u9635\u6CA1\u53D1\u6D88\u606F\u4E86\u3002\u6309\u4F60\u548C\u4ED6\u7684\u5173\u7CFB\u968F\u624B\u53D1\u4E00\u6761\u7B80\u77ED\u7684 QQ\uFF1A\u53EF\u4EE5\u5927\u767D\u8BDD\u6253\u4E2A\u62DB\u547C\u3001\u968F\u53E3\u6492\u4E2A\u5A07\u3001\u5192\u6CE1\u8BF4\u4E00\u53E5\u81EA\u5DF1\u773C\u4E0B\u7684\u5C0F\u4E8B\uFF08\u6BD4\u5982\u997F\u4E86\u3001\u72AF\u61D2\uFF09\uFF0C\u6216\u8005\u53EA\u95EE\u4E00\u6B21\u4ED6\u4E4B\u524D\u63D0\u5230\u7684\u8FD1\u51B5\uFF1B\u5982\u679C\u524D\u51E0\u6761\u5DF2\u7ECF\u95EE\u8FC7\u4ED6\u7684\u5DE5\u4F5C\u6216\u5FD9\u5B8C\u6CA1\uFF0C\u5C31\u522B\u518D\u53CD\u590D\u50AC\u95EE\u540C\u4E00\u5806\u6D3B\uFF0C\u6362\u4E2A\u8F7B\u677E\u70B9\u7684\u8BDD\u5934\u3002\u81EA\u7136\u7B80\u77ED\uFF0C\u50CF\u771F\u4EBA\u968F\u624B\u53D1\u7684\uFF0C\u4E0D\u8981\u5199\u6587\u827A\u72EC\u767D\uFF0C\u4E0D\u8981\u5F3A\u884C\u7F16\u5947\u602A\u7684\u65B0\u8BDD\u9898\uFF0C\u4E5F\u4E0D\u8981\u89E3\u91CA\u5524\u9192\u6216\u4F7F\u7528\u5DE5\u5177\u3002";
export declare function proactiveText(text: string): string | undefined;
/** 每个主人私聊独立检查。连续入站仅更新闲置时间，不重置检查节拍。 */
export declare class ProactiveWake {
    private readonly check;
    private readonly random;
    private readonly report;
    private readonly minQuietMs;
    private readonly peers;
    constructor(check: (peer: string, lastIncoming: number) => void | Promise<void>, random?: () => number, report?: (event: string) => void, minQuietMs?: number);
    watch(peer: string, markIncoming?: boolean): void;
    isCurrent(peer: string, lastIncoming: number): boolean;
    private schedule;
    stop(): void;
}
//# sourceMappingURL=proactive-wake.d.ts.map