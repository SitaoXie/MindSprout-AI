import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findLastEditableUserMessageIndex,
  rewindMessagesBeforeUserTurn,
} from './chatMessageEdit';
import { updateSessionMessages } from './chatHistory';

test('findLastEditableUserMessageIndex locates last user turn respecting compaction boundary', () => {
  const msgs = [
    { id: 'u1', role: 'user', content: 'old question' },
    { id: 'a1', role: 'assistant', content: 'old reply' },
    { id: 'u2', role: 'user', content: 'accidental send' },
    { id: 'a2', role: 'assistant', content: '已手动停止生成。' },
  ];

  assert.equal(findLastEditableUserMessageIndex(msgs, 0), 2);
  assert.equal(findLastEditableUserMessageIndex(msgs, 2), 2);
  // If everything up through index 3 was compacted, no user message remains editable
  assert.equal(findLastEditableUserMessageIndex(msgs, 3), -1);
  assert.equal(findLastEditableUserMessageIndex([], 0), -1);
});

test('rewindMessagesBeforeUserTurn cleanly drops edited user turn and all following replies', () => {
  const msgs = [
    { id: 'u1', role: 'user', content: 'q1' },
    { id: 'a1', role: 'assistant', content: 'r1' },
    { id: 'u2', role: 'user', content: 'typo q2' },
    { id: 'a2', role: 'assistant', content: '已中止本次 Agent 执行。' },
  ];

  // Rewind to last user turn u2 (e.g. after accidental send & stop)
  const resLast = rewindMessagesBeforeUserTurn(msgs, 'u2', 0);
  assert.equal(resLast.found, true);
  assert.equal(resLast.targetIndex, 2);
  assert.equal(resLast.targetMessage?.content, 'typo q2');
  assert.equal(resLast.removedCount, 2);
  assert.deepEqual(
    resLast.truncatedMessages.map((m) => m.id),
    ['u1', 'a1'],
  );

  // Rewind to first user turn u1 drops entire thread cleanly
  const resFirst = rewindMessagesBeforeUserTurn(msgs, 'u1', 0);
  assert.equal(resFirst.found, true);
  assert.equal(resFirst.truncatedMessages.length, 0);
  assert.equal(resFirst.removedCount, 4);

  // Refuses to rewind archived/compacted turns before minIndex
  const resCompacted = rewindMessagesBeforeUserTurn(msgs, 'u1', 2);
  assert.equal(resCompacted.found, false);
  assert.equal(resCompacted.truncatedMessages.length, 4);

  // Refuses to rewind an assistant message id
  const resAssistant = rewindMessagesBeforeUserTurn(msgs, 'a2', 0);
  assert.equal(resAssistant.found, false);
  assert.equal(resAssistant.truncatedMessages.length, 4);
});

test('updateSessionMessages refreshes auto-derived title when first user turn is edited and replaced', () => {
  const meta = {
    chapterId: 'u01',
    chapterCode: 'U01',
    unitId: 'u01-1',
    unitTitle: '信息的本质',
  };
  let sessions = updateSessionMessages(
    [],
    'chat-1',
    meta,
    () => [
      { id: 'u1', role: 'user', content: '手滑发错的侧栏问题', timestamp: 100 },
      { id: 'a1', role: 'assistant', content: '错误', isError: true, timestamp: 101 },
    ],
    100,
  );
  assert.equal(sessions[0].title, '手滑发错的侧栏问题');

  sessions = updateSessionMessages(
    sessions,
    'chat-1',
    meta,
    (prev) => {
      const base = rewindMessagesBeforeUserTurn(prev, 'u1', 0).truncatedMessages;
      return [
        ...base,
        { id: 'u2', role: 'user', content: '修正后的侧栏问题：香农熵定义', timestamp: 200 },
        { id: 'a2', role: 'assistant', content: '回复', timestamp: 201 },
      ];
    },
    200,
  );
  assert.equal(sessions[0].title, '修正后的侧栏问题：香农熵定义');
  assert.equal(sessions[0].messages.length, 2);
});

