/**
 * 情绪标记解析与声线配方动态路由：
 * - 把 [[情绪:…]] / [情绪:…] 以及短声线标签（[[耳语]] / [[哭腔]] / [[迷糊]]）抽成表演指令并从正文删除；
 * - 按需匹配内置声线三段公式与单句 guidance_scale，不把所有用例塞进主模型提示词。
 */
export type VoiceStyleId = 'whisper' | 'crying' | 'sleepy';
export type VoiceTransitionPhase = 'soft' | 'full' | 'after_crying';
export interface VoiceStyleContext {
    prevStyle?: VoiceStyleId;
    streak?: number;
}
export interface VoicePerformance {
    instructions: string;
    guidanceScaleEmotion: number;
    style?: VoiceStyleId;
    phase?: VoiceTransitionPhase;
}
export interface VoiceSegment extends VoicePerformance {
    text: string;
}
export declare function extractEmotionMarkers(text: string): {
    text: string;
    instructions: string;
    style?: VoiceStyleId;
};
export declare function resolveVoicePerformance(instructions: string, explicitStyle?: VoiceStyleId, defaultEmotionGuidance?: number, context?: VoiceStyleContext): VoicePerformance;
export declare function planVoiceSegments(rawText: string, options?: {
    defaultInstructions?: string;
    defaultEmotionGuidance?: number;
    prevStyle?: VoiceStyleId;
    streak?: number;
}): VoiceSegment[];
export declare const HUMMING_INSTRUCTIONS = "\u5F88\u8F7B\u5730\u54FC\u7ED9\u81EA\u5DF1\u542C\uFF0C\u8DD1\u8C03\u4E5F\u4E0D\u5728\u4E4E\uFF0C\u6C14\u58F0\u591A\uFF0C\u8BED\u901F\u6162";
export declare const HUMMING_PROMPT: string;
export declare function extractHummingMarker(text: string): {
    text: string;
    humming: boolean;
};
//# sourceMappingURL=emotion.d.ts.map