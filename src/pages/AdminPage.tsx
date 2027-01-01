import { useEffect, useMemo, useState } from 'react';
import { Database, Lock, Pencil, Plus, Power, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { maskEmail } from '../engine/emailAuth';
import {
  sanitizeSlug,
  validateCategoryInput,
  validateQuestionInput,
} from '../engine/quizEngine';
import type { Category, Difficulty, Question } from '../engine/types';

type AdminTab = 'overview' | 'questions' | 'categories' | 'players';

export function AdminPage() {
  const {
    isSignedIn,
    isAdmin,
    emailVerified,
    firebaseUser,
    privateUser,
    authBusy,
    resendEmailVerification,
    refreshVerificationStatus,
    navigate,
    categories,
    questions,
    leaderboardProfiles,
    allAttempts,
    saveQuestion,
    toggleQuestionActive,
    deleteQuestion,
    saveCategory,
    deleteCategory,
    syncSeedCatalog,
    missingBankQuestionsCount,
    autoAddMissingQuestions,
    loadAdminData,
  } = useApp();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [filterCat, setFilterCat] = useState('all');
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Question form state
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [qFormOpen, setQFormOpen] = useState(false);
  const [qCat, setQCat] = useState(categories[0]?.id ?? 'fifa-world-cup');
  const [qText, setQText] = useState('');
  const [qOptA, setQOptA] = useState('');
  const [qOptB, setQOptB] = useState('');
  const [qOptC, setQOptC] = useState('');
  const [qOptD, setQOptD] = useState('');
  const [qCorrect, setQCorrect] = useState<0 | 1 | 2 | 3>(0);
  const [qDiff, setQDiff] = useState<Difficulty>('medium');
  const [qExplanation, setQExplanation] = useState('');
  const [qActive, setQActive] = useState(true);

  // Category form state
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catFormOpen, setCatFormOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catShort, setCatShort] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catActive, setCatActive] = useState(true);

  useEffect(() => {
    if (isAdmin) {
      void loadAdminData();
    }
  }, [isAdmin, loadAdminData]);

  const filteredQuestions = useMemo(() => {
    if (filterCat === 'all') return questions;
    return questions.filter((q) => q.categoryId === filterCat);
  }, [filterCat, questions]);

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-14">
        <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-8">
          <Lock className="w-9 h-9 text-[#22C55E] mb-4" aria-hidden="true" />
          <h1 className="font-display text-3xl font-bold text-[#F1F5F2] mb-2">
            {isSignedIn ? 'Administrator Access Required' : 'Admin Sign-In Required'}
          </h1>
          {!isSignedIn ? (
            <>
              <p className="text-sm text-[#9BA8A0] leading-relaxed mb-6">
                Sign in with your authorized administrator email and password to manage questions, categories, players, and game statistics.
              </p>
              <button
                type="button"
                onClick={() => navigate('login')}
                className="w-full py-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] font-semibold text-sm transition-colors"
              >
                Sign In with Email
              </button>
            </>
          ) : !emailVerified ? (
            <>
              <p className="text-sm text-[#9BA8A0] leading-relaxed mb-5">
                Signed in as{' '}
                <span className="font-mono text-[#F1F5F2]">
                  {privateUser?.email ? maskEmail(privateUser.email) : 'player'}
                </span>
                . Please verify your email address first — administrator access requires a verified email.
              </p>
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void resendEmailVerification()}
                  className="w-full py-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] font-semibold text-sm transition-colors disabled:opacity-60"
                >
                  Send Verification Email
                </button>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void refreshVerificationStatus()}
                  className="w-full py-3 rounded-lg bg-[#141C18] hover:bg-[#1B2520] border border-white/[0.12] text-[#F1F5F2] font-semibold text-sm transition-colors disabled:opacity-60"
                >
                  I Have Verified — Check Again
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-[#9BA8A0] leading-relaxed mb-4">
                Your signed-in account (
                <span className="font-mono text-[#F1F5F2]">
                  {privateUser?.email ? maskEmail(privateUser.email) : 'verified user'}
                </span>
                ) does not currently have administrator permissions.
              </p>
              <div className="rounded-lg bg-[#141C18] border border-white/[0.08] p-4 mb-6 text-xs text-[#9BA8A0] space-y-2">
                <p className="text-[#F1F5F2] font-medium">To authorize this account as an admin:</p>
                <p>
                  In Firebase Console &rarr; Firestore Database, add a document at{' '}
                  <code className="font-mono text-[#22C55E]">admins/{firebaseUser?.uid}</code> with fields{' '}
                  <code className="font-mono text-[#C4CFC8]">uid</code> (same string) and{' '}
                  <code className="font-mono text-[#C4CFC8]">createdAt</code> (timestamp), then reload.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('dashboard')}
                className="w-full py-3 rounded-lg bg-[#141C18] hover:bg-[#1B2520] border border-white/[0.12] text-[#F1F5F2] font-semibold text-sm transition-colors"
              >
                Back to Player Dashboard
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  const openNewQuestion = () => {
    setEditingQuestionId(null);
    setQCat(categories[0]?.id ?? 'fifa-world-cup');
    setQText('');
    setQOptA('');
    setQOptB('');
    setQOptC('');
    setQOptD('');
    setQCorrect(0);
    setQDiff('medium');
    setQExplanation('');
    setQActive(true);
    setErrorMsg(null);
    setQFormOpen(true);
  };

  const openEditQuestion = (q: Question) => {
    setEditingQuestionId(q.id);
    setQCat(q.categoryId);
    setQText(q.text);
    setQOptA(q.options[0]);
    setQOptB(q.options[1]);
    setQOptC(q.options[2]);
    setQOptD(q.options[3]);
    setQCorrect(q.correctIndex);
    setQDiff(q.difficulty);
    setQExplanation(q.explanation);
    setQActive(q.isActive);
    setErrorMsg(null);
    setQFormOpen(true);
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusyMsg(null);

    const options = [qOptA.trim(), qOptB.trim(), qOptC.trim(), qOptD.trim()];
    const err = validateQuestionInput({
      categoryId: qCat,
      text: qText,
      options,
      correctIndex: qCorrect,
      difficulty: qDiff,
      explanation: qExplanation,
    });
    if (err) {
      setErrorMsg(err);
      return;
    }

    const isNew = !editingQuestionId;
    const id = editingQuestionId ?? `q-${Date.now().toString(36)}`;
    const payload: Question = {
      id,
      categoryId: qCat,
      text: qText.trim(),
      options: options as [string, string, string, string],
      correctIndex: qCorrect,
      difficulty: qDiff,
      explanation: qExplanation.trim(),
      isActive: qActive,
    };

    try {
      await saveQuestion(payload, isNew);
      setBusyMsg(isNew ? 'Question added.' : 'Question updated.');
      setQFormOpen(false);
    } catch (saveErr) {
      setErrorMsg(saveErr instanceof Error ? saveErr.message : 'Failed to save question.');
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    setErrorMsg(null);
    setBusyMsg(null);
    try {
      await deleteQuestion(id);
      setBusyMsg('Question deleted.');
    } catch {
      setErrorMsg('Could not delete question.');
    }
  };

  const handleToggleQuestion = async (q: Question) => {
    setErrorMsg(null);
    try {
      await toggleQuestionActive(q.id, !q.isActive);
      setBusyMsg(`Question ${!q.isActive ? 'activated' : 'deactivated'}.`);
    } catch {
      setErrorMsg('Could not update question status.');
    }
  };

  const openNewCategory = () => {
    setEditingCatId(null);
    setCatName('');
    setCatShort('');
    setCatDesc('');
    setCatActive(true);
    setErrorMsg(null);
    setCatFormOpen(true);
  };

  const openEditCategory = (c: Category) => {
    setEditingCatId(c.id);
    setCatName(c.name);
    setCatShort(c.shortName);
    setCatDesc(c.description);
    setCatActive(c.isActive);
    setErrorMsg(null);
    setCatFormOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusyMsg(null);

    const err = validateCategoryInput({ name: catName, shortName: catShort, description: catDesc });
    if (err) {
      setErrorMsg(err);
      return;
    }

    const isNew = !editingCatId;
    const id = editingCatId ?? sanitizeSlug(catShort, `cat-${Date.now().toString(36)}`);
    const payload: Category = {
      id,
      name: catName.trim(),
      shortName: catShort.trim(),
      description: catDesc.trim(),
      isActive: catActive,
      sortOrder: isNew
        ? categories.length + 1
        : categories.find((c) => c.id === id)?.sortOrder ?? categories.length + 1,
    };

    try {
      await saveCategory(payload, isNew);
      setBusyMsg(isNew ? 'Category created.' : 'Category updated.');
      setCatFormOpen(false);
    } catch (saveErr) {
      setErrorMsg(saveErr instanceof Error ? saveErr.message : 'Failed to save category.');
    }
  };

  const handleAutoAddQuestions = async () => {
    setErrorMsg(null);
    setBusyMsg('Checking question bank and adding missing questions...');
    try {
      const added = await autoAddMissingQuestions();
      if (added === 0) {
        setBusyMsg('All 160 built-in verified questions are already in the database.');
      } else {
        setBusyMsg(`Auto-added ${added} new verified questions without changing existing records.`);
      }
    } catch {
      setBusyMsg(null);
      setErrorMsg('Failed to auto-add new questions.');
    }
  };

  const handleSyncCatalog = async () => {
    setErrorMsg(null);
    setBusyMsg('Resetting starter catalog...');
    try {
      await syncSeedCatalog();
      setBusyMsg('Starter catalog (8 categories, 160 questions, levels & badges) synced.');
    } catch {
      setBusyMsg(null);
      setErrorMsg('Failed to sync starter catalog.');
    }
  };

  const activeQCount = questions.filter((q) => q.isActive).length;
  const activeCatCount = categories.filter((c) => c.isActive).length;
  const categoryName = (id: string) => categories.find((c) => c.id === id)?.shortName ?? id;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-semibold text-[#22C55E] mb-2">Administration</p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#F1F5F2] tracking-tight">
            Admin Dashboard
          </h1>
          <p className="text-sm text-[#9BA8A0] mt-1">
            Manage trivia questions, categories, player standings, and game statistics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
          <button
            type="button"
            disabled={missingBankQuestionsCount === 0}
            onClick={() => void handleAutoAddQuestions()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:bg-[#141C18] disabled:text-[#6E7B73] disabled:border disabled:border-white/[0.08] text-sm font-semibold text-[#051109] whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {missingBankQuestionsCount > 0
              ? `Auto-Add Questions (+${missingBankQuestionsCount})`
              : 'All Questions Synced'}
          </button>

          <button
            type="button"
            onClick={() => void handleSyncCatalog()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#141C18] hover:bg-[#1B2520] border border-white/[0.12] text-sm font-medium text-[#F1F5F2] whitespace-nowrap shrink-0"
          >
            <Database className="w-4 h-4 text-[#22C55E]" aria-hidden="true" />
            Reset Starter Catalog
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0E1411] border border-white/[0.08] mb-6 overflow-x-auto max-w-full">
        {(
          [
            ['overview', 'Overview'],
            ['questions', 'Questions'],
            ['categories', 'Categories'],
            ['players', 'Players & Scores'],
          ] as [AdminTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              tab === id ? 'bg-[#22C55E] text-[#051109]' : 'text-[#9BA8A0] hover:text-[#F1F5F2]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {busyMsg && (
        <p role="status" className="mb-5 text-sm text-[#86EFAC] bg-[#22C55E]/10 border border-[#22C55E]/25 rounded-lg px-4 py-2.5">
          {busyMsg}
        </p>
      )}
      {errorMsg && (
        <p role="alert" className="mb-5 text-sm text-[#FCA5A5] bg-red-500/10 border border-red-500/25 rounded-lg px-4 py-2.5">
          {errorMsg}
        </p>
      )}

      {tab === 'overview' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-5">
            <p className="text-xs text-[#9BA8A0] mb-1">Active Questions</p>
            <p className="font-mono tabular-nums text-3xl font-semibold text-[#F1F5F2]">
              {activeQCount} <span className="text-sm text-[#6E7B73] font-normal">/ {questions.length}</span>
            </p>
          </div>
          <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-5">
            <p className="text-xs text-[#9BA8A0] mb-1">Active Categories</p>
            <p className="font-mono tabular-nums text-3xl font-semibold text-[#F1F5F2]">
              {activeCatCount}
            </p>
          </div>
          <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-5">
            <p className="text-xs text-[#9BA8A0] mb-1">Players Listed</p>
            <p className="font-mono tabular-nums text-3xl font-semibold text-[#22C55E]">
              {leaderboardProfiles.length}
            </p>
          </div>
          <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] p-5">
            <p className="text-xs text-[#9BA8A0] mb-1">Recorded Attempts</p>
            <p className="font-mono tabular-nums text-3xl font-semibold text-[#F1F5F2]">
              {allAttempts.length}
            </p>
          </div>
        </div>
      )}

      {tab === 'questions' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <select
              aria-label="Filter questions by category"
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg bg-[#0E1411] border border-white/[0.12] text-sm text-[#F1F5F2] w-full sm:w-64"
            >
              <option value="all">All Categories ({questions.length})</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={openNewQuestion}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] text-sm font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Question
            </button>
          </div>

          {qFormOpen && (
            <form
              onSubmit={(e) => void handleSaveQuestion(e)}
              className="rounded-xl bg-[#0E1411] border border-[#22C55E]/30 p-6 space-y-4"
            >
              <h2 className="font-display text-2xl font-bold text-[#F1F5F2]">
                {editingQuestionId ? 'Edit Question' : 'Add New Question'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="text-xs text-[#9BA8A0]">
                  Category
                  <select
                    value={qCat}
                    onChange={(e) => setQCat(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-[#9BA8A0]">
                  Difficulty
                  <select
                    value={qDiff}
                    onChange={(e) => setQDiff(e.target.value as Difficulty)}
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2]"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </label>
                <label className="text-xs text-[#9BA8A0]">
                  Correct Answer
                  <select
                    value={qCorrect}
                    onChange={(e) => setQCorrect(Number(e.target.value) as 0 | 1 | 2 | 3)}
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2]"
                  >
                    <option value={0}>Option A</option>
                    <option value={1}>Option B</option>
                    <option value={2}>Option C</option>
                    <option value={3}>Option D</option>
                  </select>
                </label>
              </div>

              <label className="block text-xs text-[#9BA8A0]">
                Question Text
                <input
                  type="text"
                  required
                  value={qText}
                  onChange={(e) => setQText(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  ['Option A', qOptA, setQOptA],
                  ['Option B', qOptB, setQOptB],
                  ['Option C', qOptC, setQOptC],
                  ['Option D', qOptD, setQOptD],
                ].map(([label, val, setter]) => (
                  <label key={label as string} className="text-xs text-[#9BA8A0]">
                    {label as string}
                    <input
                      type="text"
                      required
                      value={val as string}
                      onChange={(e) => (setter as (v: string) => void)(e.target.value)}
                      className="mt-1 w-full px-3 py-2 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2]"
                    />
                  </label>
                ))}
              </div>

              <label className="block text-xs text-[#9BA8A0]">
                Explanation
                <textarea
                  rows={2}
                  required
                  value={qExplanation}
                  onChange={(e) => setQExplanation(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2]"
                />
              </label>

              <label className="inline-flex items-center gap-2 text-sm text-[#F1F5F2]">
                <input
                  type="checkbox"
                  checked={qActive}
                  onChange={(e) => setQActive(e.target.checked)}
                  className="accent-[#22C55E]"
                />
                Active (visible in quizzes)
              </label>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] font-semibold text-sm"
                >
                  Save Question
                </button>
                <button
                  type="button"
                  onClick={() => setQFormOpen(false)}
                  className="px-4 py-2.5 rounded-lg bg-[#141C18] text-[#9BA8A0] hover:text-[#F1F5F2] text-sm font-medium"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs text-[#9BA8A0]">
                    <th className="text-left font-medium px-5 py-3">Question</th>
                    <th className="text-left font-medium px-3 py-3">Category</th>
                    <th className="text-left font-medium px-3 py-3">Status</th>
                    <th className="text-right font-medium px-5 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredQuestions.map((q) => (
                    <tr key={q.id} className="hover:bg-white/[0.02]">
                      <td className="px-5 py-3.5 max-w-md">
                        <p className="text-[#F1F5F2] font-medium line-clamp-2">{q.text}</p>
                        <p className="text-xs text-[#6E7B73] capitalize mt-0.5">
                          {q.difficulty} &middot; Answer: {String.fromCharCode(65 + q.correctIndex)}
                        </p>
                      </td>
                      <td className="px-3 py-3.5 text-[#C4CFC8] whitespace-nowrap">
                        {categoryName(q.categoryId)}
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap text-xs font-medium">
                        <span className={q.isActive ? 'text-[#22C55E]' : 'text-[#6E7B73]'}>
                          {q.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleToggleQuestion(q)}
                            className="p-2 rounded-lg hover:bg-white/[0.06] text-[#9BA8A0] hover:text-[#F1F5F2]"
                            aria-label={`${q.isActive ? 'Deactivate' : 'Activate'} question ${q.id}`}
                          >
                            <Power className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditQuestion(q)}
                            className="p-2 rounded-lg hover:bg-white/[0.06] text-[#9BA8A0] hover:text-[#F1F5F2]"
                            aria-label={`Edit question ${q.id}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteQuestion(q.id)}
                            className="p-2 rounded-lg hover:bg-red-500/15 text-[#9BA8A0] hover:text-red-400"
                            aria-label={`Delete question ${q.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'categories' && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openNewCategory}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#051109] text-sm font-semibold"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Category
            </button>
          </div>

          {catFormOpen && (
            <form
              onSubmit={(e) => void handleSaveCategory(e)}
              className="rounded-xl bg-[#0E1411] border border-[#22C55E]/30 p-6 space-y-4"
            >
              <h2 className="font-display text-2xl font-bold text-[#F1F5F2]">
                {editingCatId ? 'Edit Category' : 'Add Category'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="text-xs text-[#9BA8A0]">
                  Category Name
                  <input
                    type="text"
                    required
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2]"
                  />
                </label>
                <label className="text-xs text-[#9BA8A0]">
                  Short Label
                  <input
                    type="text"
                    required
                    value={catShort}
                    onChange={(e) => setCatShort(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2]"
                  />
                </label>
              </div>
              <label className="block text-xs text-[#9BA8A0]">
                Description
                <textarea
                  rows={2}
                  required
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-lg bg-[#141C18] border border-white/[0.12] text-sm text-[#F1F5F2]"
                />
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-[#F1F5F2]">
                <input
                  type="checkbox"
                  checked={catActive}
                  onChange={(e) => setCatActive(e.target.checked)}
                  className="accent-[#22C55E]"
                />
                Active
              </label>
              <div className="flex gap-3">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-[#22C55E] text-[#051109] font-semibold text-sm"
                >
                  Save Category
                </button>
                <button
                  type="button"
                  onClick={() => setCatFormOpen(false)}
                  className="px-4 py-2.5 rounded-lg bg-[#141C18] text-[#9BA8A0] text-sm font-medium"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs text-[#9BA8A0]">
                    <th className="text-left font-medium px-5 py-3">Name</th>
                    <th className="text-right font-medium px-3 py-3">Questions</th>
                    <th className="text-left font-medium px-3 py-3">Status</th>
                    <th className="text-right font-medium px-5 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {categories.map((c) => {
                    const count = questions.filter((q) => q.categoryId === c.id).length;
                    return (
                      <tr key={c.id}>
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-[#F1F5F2]">{c.name}</div>
                          <div className="text-xs text-[#6E7B73]">{c.description}</div>
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono tabular-nums text-[#C4CFC8]">
                          {count}
                        </td>
                        <td className="px-3 py-3.5 text-xs font-medium">
                          <span className={c.isActive ? 'text-[#22C55E]' : 'text-[#6E7B73]'}>
                            {c.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditCategory(c)}
                            className="p-2 rounded-lg hover:bg-white/[0.06] text-[#9BA8A0] hover:text-[#F1F5F2]"
                            aria-label={`Edit category ${c.name}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteCategory(c.id)}
                            className="p-2 rounded-lg hover:bg-red-500/15 text-[#9BA8A0] hover:text-red-400"
                            aria-label={`Delete category ${c.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'players' && (
        <div className="rounded-xl bg-[#0E1411] border border-white/[0.08] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs text-[#9BA8A0]">
                  <th className="text-left font-medium px-5 py-3">Player</th>
                  <th className="text-right font-medium px-3 py-3">Level</th>
                  <th className="text-right font-medium px-3 py-3">Quizzes</th>
                  <th className="text-right font-medium px-3 py-3">Weekly</th>
                  <th className="text-right font-medium px-3 py-3">Monthly</th>
                  <th className="text-right font-medium px-5 py-3">Total Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {leaderboardProfiles.map((p) => (
                  <tr key={p.uid}>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-[#F1F5F2]">{p.displayName}</div>
                      <div className="text-xs text-[#6E7B73]">@{p.username}</div>
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono tabular-nums text-[#C4CFC8]">
                      Lv. {p.level}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono tabular-nums text-[#9BA8A0]">
                      {p.quizzesCompleted}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono tabular-nums text-[#9BA8A0]">
                      {p.weeklyPoints}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono tabular-nums text-[#9BA8A0]">
                      {p.monthlyPoints}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono tabular-nums font-semibold text-[#22C55E]">
                      {p.totalPoints}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
