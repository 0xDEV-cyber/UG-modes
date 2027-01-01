/**
 * Future WhatsApp Cloud API Private-Chat Integration Contract.
 *
 * Intentionally NOT connected to WhatsApp yet.
 * When adding a webhook service later, route inbound 1:1 private messages
 * through this adapter so both Web and WhatsApp share the exact same
 * quiz engine, questions, scoring rules, and player database.
 *
 * Group API support is intentionally not assumed.
 */

import { advanceSession, createQuizSession, finalizeSession, submitAnswer } from './quizEngine';
import type { Question, QuizAttempt, QuizSession } from './types';

export interface InboundPrivateMessage {
  waUserId: string;
  messageText: string;
  timestampIso: string;
}

export interface OutboundPrivateReply {
  toWaUserId: string;
  body: string;
  quickReplies?: string[];
}

export interface WhatsAppSessionPort {
  getActiveSession(waUserId: string): Promise<QuizSession | null>;
  saveSession(waUserId: string, session: QuizSession): Promise<void>;
  recordAttempt(attempt: QuizAttempt): Promise<void>;
  getPlayerUidByPhone(waUserId: string): Promise<string | null>;
  listActiveQuestions(): Promise<Question[]>;
}

const OPTION_LETTER_MAP: Record<string, 0 | 1 | 2 | 3> = {
  A: 0,
  B: 1,
  C: 2,
  D: 3,
};

export function formatQuestionForPrivateChat(question: Question, index: number, total: number): string {
  const choices = question.options
    .map((opt, i) => `${String.fromCharCode(65 + i)}) ${opt}`)
    .join('\n');
  return `Question ${index + 1}/${total}\n\n${question.text}\n\n${choices}\n\nReply A, B, C, or D.`;
}

export async function handlePrivateWhatsAppMessage(
  msg: InboundPrivateMessage,
  port: WhatsAppSessionPort
): Promise<OutboundPrivateReply> {
  const trimmed = msg.messageText.trim().toUpperCase();
  const active = await port.getActiveSession(msg.waUserId);

  if (trimmed === 'PLAY' || trimmed === 'START' || !active) {
    const questions = await port.listActiveQuestions();
    const session = createQuizSession({
      sessionId: `wa-${Date.now()}`,
      categoryId: 'all',
      difficulty: 'all',
      count: 5,
      questions,
      channel: 'whatsapp',
    });
    await port.saveSession(msg.waUserId, session);
    const first = questions.find((q) => q.id === session.questionIds[0]);
    if (!first) {
      return { toWaUserId: msg.waUserId, body: 'No active football questions are available right now.' };
    }
    return {
      toWaUserId: msg.waUserId,
      body: `UG MODS Football Quiz\n\n${formatQuestionForPrivateChat(first, 0, session.questionIds.length)}`,
      quickReplies: ['A', 'B', 'C', 'D'],
    };
  }

  const chosen = OPTION_LETTER_MAP[trimmed];
  if (chosen === undefined) {
    return {
      toWaUserId: msg.waUserId,
      body: 'Reply with A, B, C, or D to answer the current question, or PLAY to start a new quiz.',
      quickReplies: ['A', 'B', 'C', 'D'],
    };
  }

  const questions = await port.listActiveQuestions();
  const currentId = active.questionIds[active.currentIndex];
  const currentQ = questions.find((q) => q.id === currentId);
  if (!currentQ) {
    return { toWaUserId: msg.waUserId, body: 'Current question could not be loaded. Reply PLAY to restart.' };
  }

  const result = submitAnswer(active, currentQ, chosen);
  if (result.duplicate) {
    return { toWaUserId: msg.waUserId, body: 'You already answered this question.' };
  }

  const advanced = advanceSession(result.session);
  await port.saveSession(msg.waUserId, advanced);

  const feedback = result.record.isCorrect
    ? `Correct! +10 pts\n${currentQ.explanation}`
    : `Incorrect (0 pts). Correct answer: ${String.fromCharCode(65 + currentQ.correctIndex)}\n${currentQ.explanation}`;

  if (advanced.completed) {
    const uid = await port.getPlayerUidByPhone(msg.waUserId);
    if (uid) {
      await port.recordAttempt(finalizeSession(advanced, uid));
    }
    return {
      toWaUserId: msg.waUserId,
      body: `${feedback}\n\nQuiz complete! Final score: ${advanced.score} pts. Reply PLAY for another round.`,
    };
  }

  const nextQ = questions.find((q) => q.id === advanced.questionIds[advanced.currentIndex]);
  const nextBody = nextQ
    ? formatQuestionForPrivateChat(nextQ, advanced.currentIndex, advanced.questionIds.length)
    : '';
  return {
    toWaUserId: msg.waUserId,
    body: `${feedback}\n\n${nextBody}`,
    quickReplies: ['A', 'B', 'C', 'D'],
  };
}
