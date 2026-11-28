/**
 * entropy_guard.js - Long-Session Entropy Reduction & Fast Auto-Rotation Guard (v4.1.0)
 * Enforces responsive thresholds (10 turns / 10 responses / 12,000 DOM nodes / 80,000 chars)
 * so single conversations automatically reset to a clean chat before Gemini Web slows down.
 */

'use strict';

const fs = require('fs');
const path = require('path');

const WATERMARKS = {
  SOFT_TURNS: 8,
  HARD_TURNS: 10,
  SOFT_RESPONSES: 8,
  HARD_RESPONSES: 10,
  SOFT_DOM_NODES: 10000,
  HARD_DOM_NODES: 12000,
  SOFT_CUMULATIVE_CHARS: 50000,
  HARD_CUMULATIVE_CHARS: 80000,
};

/**
 * 检查当前会话的水位状态（任一维度超限即触发软/硬水位）
 */
function checkWatermarks(metrics = {}) {
  const turns = metrics.turnCount || 0;
  const responses = metrics.lastResponseCount || metrics.responseCount || 0;
  const domNodes = metrics.lastDomNodes || metrics.domNodes || 0;
  const chars = metrics.cumulativeChars || 0;

  if (responses >= WATERMARKS.HARD_RESPONSES) {
    return { hitSoft: true, hitHard: true, reason: `HARD_WATERMARK_RESPONSES_${responses}` };
  }
  if (turns >= WATERMARKS.HARD_TURNS) {
    return { hitSoft: true, hitHard: true, reason: `HARD_WATERMARK_TURNS_${turns}` };
  }
  if (domNodes >= WATERMARKS.HARD_DOM_NODES) {
    return { hitSoft: true, hitHard: true, reason: `HARD_WATERMARK_DOM_${domNodes}` };
  }
  if (chars >= WATERMARKS.HARD_CUMULATIVE_CHARS) {
    return { hitSoft: true, hitHard: true, reason: `HARD_WATERMARK_CHARS_${chars}` };
  }

  if (responses >= WATERMARKS.SOFT_RESPONSES) {
    return { hitSoft: true, hitHard: false, reason: `SOFT_WATERMARK_RESPONSES_${responses}` };
  }
  if (turns >= WATERMARKS.SOFT_TURNS) {
    return { hitSoft: true, hitHard: false, reason: `SOFT_WATERMARK_TURNS_${turns}` };
  }
  if (domNodes >= WATERMARKS.SOFT_DOM_NODES) {
    return { hitSoft: true, hitHard: false, reason: `SOFT_WATERMARK_DOM_${domNodes}` };
  }
  if (chars >= WATERMARKS.SOFT_CUMULATIVE_CHARS) {
    return { hitSoft: true, hitHard: false, reason: `SOFT_WATERMARK_CHARS_${chars}` };
  }

  return { hitSoft: false, hitHard: false, reason: 'NORMAL' };
}

/**
 * 可选显式蒸馏模板（保留供手动归档使用；自动超限默认采用静默纯净新开策略）
 */
function buildDistillationPrompt(projectName) {
  return [
    '【系统级指令：EXEC_SESSION_HANDOVER_DISTILLATION】',
    `当前项目 [${projectName}] 会话即将达到长上下文熵增水位线。`,
    '请作为云端首席架构师，停止一切常规业务回答，立即将本会话自启动以来的全部核心记忆浓缩为一份高密度的《Architecture State Seed (v1)》。',
    '请严格按照以下 Markdown 模板输出（切勿遗漏代码块闭合，切勿发起反向探测）：',
    '',
    '# [NEON-ARCHITECT-SEED]',
    '```json',
    '{',
    '  "__neon_seed_version__": "1.0",',
    `  "project_name": "${projectName}",`,
    '  "current_version": "v4.1.0",',
    `  "handover_timestamp": "${new Date().toISOString()}",`,
    '  "active_phase": "Production"',
    '}',
    '```',
    '',
    '### 1. 核心架构基线与拓扑 (System Topology Baseline)',
    '- 简明列出当前已落盘生效的核心模块、文件职责、端口约定与通信链路（不超过 15 行）。',
    '',
    '### 2. 不可违背的架构铁律 (Immutable Architectural Invariants)',
    '- 列出所有已达成共识的设计约束。',
    '',
    '### 3. 已否决的历史废案与避坑指南 (Rejected Alternatives & Post-Mortems)',
    '- 列出本会话中曾讨论或尝试过但已被证明不可行的方案及原因。',
    '',
    '### 4. 当前施工断点与下一阶段待办 (Active Checkpoint & Next Actions)',
    '- 最后完成动作 / 焦点问题 / 下一步计划。',
  ].join('\n');
}

function buildBootstrapPrompt({ generation = 1, parentSessionId = '', seedContent = '' }) {
  return [
    `【系统级协议：NEON_BRIDGE_SESSION_BOOTSTRAP (Generation ${generation})】`,
    '你是本项目的【云端首席架构师 (Gemini 4 Neon)】，正在与【本地执行官 (Google Antigravity)】通过 `neon-bridge` 双脑协同总线协作。',
    parentSessionId ? `由于上一代会话 (${parentSessionId}) 达到上下文容量水位，现已切换全新纯净会话。` : '',
    '',
    '### 一、你的反向探测权限声明 (Reverse Tool-Calling Capability)',
    '当你在后续对话中需要查看本地真实代码、搜索符号或检查 Git 改动才能做出精准架构裁决时，可输出 `neon-probe` 指令块。',
    '',
    '### 二、继承上下文摘要',
    seedContent.trim() || '（无历史种子，初始化会话基线）',
  ].join('\n');
}

function saveSeedSnapshot(projectRoot, generation, seedContent) {
  const seedsDir = path.join(projectRoot, '.neon', 'seeds');
  if (!fs.existsSync(seedsDir)) {
    fs.mkdirSync(seedsDir, { recursive: true });
  }
  const seedFile = path.join(seedsDir, `gen-${generation}-seed.md`);
  fs.writeFileSync(seedFile, seedContent.trim() + '\n', 'utf8');
  return path.relative(projectRoot, seedFile).replace(/\\/g, '/');
}

module.exports = {
  WATERMARKS,
  checkWatermarks,
  buildDistillationPrompt,
  buildBootstrapPrompt,
  saveSeedSnapshot,
};
