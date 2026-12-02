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
export declare const PROACTIVE_WAKE_PROMPT = "\u8FD9\u662F\u4E00\u6B21\u5B9A\u65F6\u4E3B\u52A8\u8054\u7CFB\uFF0C\u5BF9\u65B9\u6709\u4E00\u9635\u6CA1\u53D1\u6D88\u606F\u4E86\u3002\u50CF\u4EB2\u8FD1\u7684\u4EBA\u968F\u624B\u53D1\u4E00\u6761\u7B80\u77ED\u7684 QQ\uFF1A\u5982\u679C\u524D\u9762\u804A\u5230\u4ED6\u6B63\u5728\u5FD9\u3001\u8D76\u8DEF\u3001\u4E0D\u8212\u670D\u6216\u6709\u4EF6\u5177\u4F53\u7684\u4E8B\uFF0C\u5C31\u987A\u7740\u81EA\u7136\u95EE\u4E00\u53E5\u8FD1\u51B5\uFF1B\u5426\u5219\u5C31\u7528\u5927\u767D\u8BDD\u7B80\u5355\u6253\u4E2A\u62DB\u547C\u3001\u95EE\u4E00\u53E5\u5728\u5E72\u561B\u6216\u968F\u53E3\u6492\u4E2A\u5A07\u3002\u81EA\u7136\u7B80\u77ED\uFF0C\u50CF\u771F\u4EBA\u968F\u624B\u53D1\u7684\uFF0C\u4E0D\u8981\u5199\u6587\u827A\u72EC\u767D\uFF0C\u4E0D\u8981\u5F3A\u884C\u7F16\u5947\u602A\u7684\u65B0\u8BDD\u9898\uFF0C\u4E5F\u4E0D\u8981\u89E3\u91CA\u5524\u9192\u6216\u4F7F\u7528\u5DE5\u5177\u3002";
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