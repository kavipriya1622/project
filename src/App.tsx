import React, { useRef, useState } from 'react';
import { POLICY_DOCUMENTS, SAMPLE_USERS } from './data/sampleData';
import {
  AskResult,
  DraftTicket,
  QuestionHistoryEntry,
  Ticket,
  User,
} from './types';
import {
  answerPolicyQuestion,
  canAccessDocument,
  createTicketDraftFromQuestion,
} from './utils/policyAssistant';

type TabKey = 'ask' | 'helpdesk' | 'mydata';

const DEFAULT_QUESTION = 'How many days of annual leave do I get?';

function formatTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(SAMPLE_USERS[0]);
  const [activeTab, setActiveTab] = useState<TabKey>('ask');

  // Ask tab state
  const [questionInput, setQuestionInput] = useState<string>(DEFAULT_QUESTION);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [askResult, setAskResult] = useState<AskResult | null>(null);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [feedbackGiven, setFeedbackGiven] = useState<'yes' | 'no' | null>(null);

  // Per-user history & helpdesk tickets (keyed in simple arrays filtered by user or reset on sign out)
  const [historyByUser, setHistoryByUser] = useState<Record<string, QuestionHistoryEntry[]>>({});
  const [ticketsByUser, setTicketsByUser] = useState<Record<string, Ticket[]>>({});
  const [ticketCounter, setTicketCounter] = useState<number>(1001);

  // Helpdesk draft state (FR-04)
  const [draftTicket, setDraftTicket] = useState<DraftTicket>(() =>
    createTicketDraftFromQuestion('Clarification on unused annual leave carryover')
  );
  const [draftTopicInput, setDraftTopicInput] = useState<string>('');
  const confirmedDraftIdsRef = useRef<Set<string>>(new Set());

  const userHistory = currentUser ? historyByUser[currentUser.id] ?? [] : [];
  const userTickets = currentUser ? ticketsByUser[currentUser.id] ?? [] : [];

  function runQuestion(rawQuestion: string) {
    if (!currentUser) return;
    const trimmed = rawQuestion.trim();
    if (!trimmed) {
      setValidationError('Please enter a policy question before clicking Ask.');
      return;
    }

    setValidationError(null);
    const result = answerPolicyQuestion(trimmed, currentUser);
    setAskResult(result);
    setFeedbackGiven(null);

    const entryId = `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setActiveHistoryId(entryId);

    const newEntry: QuestionHistoryEntry = {
      id: entryId,
      question: trimmed,
      status: result.status,
      answerPreview:
        result.status === 'answered'
          ? result.answerText
          : result.message,
      sources:
        result.status === 'answered'
          ? result.sources.map((s) => s.label)
          : [],
      useful: null,
      timestamp: formatTime(new Date()),
    };

    setHistoryByUser((prev) => ({
      ...prev,
      [currentUser.id]: [newEntry, ...(prev[currentUser.id] ?? [])],
    }));
  }

  function handleAskSubmit(e: React.FormEvent) {
    e.preventDefault();
    runQuestion(questionInput);
  }

  function handleSampleQuestion(sample: string) {
    setQuestionInput(sample);
    runQuestion(sample);
  }

  function handleFeedback(choice: 'yes' | 'no') {
    if (!currentUser || !activeHistoryId) return;
    setFeedbackGiven(choice);
    setHistoryByUser((prev) => ({
      ...prev,
      [currentUser.id]: (prev[currentUser.id] ?? []).map((item) =>
        item.id === activeHistoryId ? { ...item, useful: choice } : item
      ),
    }));
  }

  function handleRaiseTicketFromAsk(question: string) {
    const newDraft = createTicketDraftFromQuestion(question);
    setDraftTicket(newDraft);
    setDraftTopicInput('');
    setActiveTab('helpdesk');
  }

  function handleGenerateDraft(e: React.FormEvent) {
    e.preventDefault();
    const topic = draftTopicInput.trim() || questionInput.trim();
    if (!topic) return;
    setDraftTicket(createTicketDraftFromQuestion(topic));
  }

  // FR-04: Clicking Confirm creates exactly one ticket; clicking again must not create a duplicate.
  function handleConfirmTicket() {
    if (!currentUser) return;
    if (
      draftTicket.confirmedTicketId !== null ||
      confirmedDraftIdsRef.current.has(draftTicket.draftId)
    ) {
      return;
    }

    const cleanTitle = draftTicket.title.trim();
    const cleanDescription = draftTicket.description.trim();
    if (!cleanTitle || !cleanDescription) {
      return;
    }

    confirmedDraftIdsRef.current.add(draftTicket.draftId);
    const createdId = `HD-${ticketCounter}`;
    setTicketCounter((c) => c + 1);

    const newTicket: Ticket = {
      id: createdId,
      title: cleanTitle,
      description: cleanDescription,
      status: 'Open',
      requesterEmail: currentUser.email,
      createdAt: formatTime(new Date()),
    };

    setTicketsByUser((prev) => ({
      ...prev,
      [currentUser.id]: [newTicket, ...(prev[currentUser.id] ?? [])],
    }));

    setDraftTicket((prev) => ({
      ...prev,
      confirmedTicketId: createdId,
    }));
  }

  function handleStartNewDraft() {
    setDraftTicket(
      createTicketDraftFromQuestion(
        draftTopicInput.trim() || 'General policy clarification request'
      )
    );
  }

  function handleSignOut() {
    setCurrentUser(null);
    setAskResult(null);
    setValidationError(null);
    setFeedbackGiven(null);
    setActiveHistoryId(null);
  }

  function handleSignIn(user: User) {
    setCurrentUser(user);
    setActiveTab('ask');
    setQuestionInput(DEFAULT_QUESTION);
    setAskResult(null);
    setValidationError(null);
    setFeedbackGiven(null);
    setActiveHistoryId(null);
    setDraftTicket(
      createTicketDraftFromQuestion('Clarification on unused annual leave carryover')
    );
  }

  function handleClearHistory() {
    if (!currentUser) return;
    setHistoryByUser((prev) => ({
      ...prev,
      [currentUser.id]: [],
    }));
    setActiveHistoryId(null);
    setFeedbackGiven(null);
  }

  return (
    <div className="min-h-screen bg-[#f3f4f6] text-gray-900">
      {/* Top Header Bar */}
      <header className="bg-[#0b5470] text-white">
        <div className="mx-auto flex h-14 max-w-[700px] items-center justify-between gap-4 px-4">
          <span className="text-base font-semibold tracking-tight whitespace-nowrap shrink-0">
            PolicyDesk
          </span>

          {currentUser ? (
            <div className="flex items-center gap-4 text-sm min-w-0">
              <span className="truncate text-white/95">
                {currentUser.email} ({currentUser.roleLabel})
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="text-white underline underline-offset-2 hover:text-white/80 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Sign out
              </button>
            </div>
          ) : (
            <span className="text-sm text-white/85 whitespace-nowrap shrink-0">
              Signed out
            </span>
          )}
        </div>
      </header>

      {/* Signed-out View */}
      {!currentUser ? (
        <main className="mx-auto max-w-[700px] px-4 py-8">
          <section className="rounded border border-gray-200 bg-white p-6">
            <h1 className="text-lg font-semibold text-gray-900">
              Sign in to PolicyDesk
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              Choose a sample employee account to test document access and policy answers.
            </p>

            <div className="mt-5 divide-y divide-gray-200 border border-gray-200 rounded">
              {SAMPLE_USERS.map((user) => (
                <div
                  key={user.id}
                  className="flex flex-wrap items-center justify-between gap-4 p-4"
                >
                  <div>
                    <div className="text-sm font-medium text-gray-900">
                      {user.name} — {user.email}
                    </div>
                    <div className="mt-0.5 text-xs text-gray-600">
                      Department: {user.department} · Role: {user.roleLabel}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSignIn(user)}
                    className="min-h-[40px] rounded bg-[#0b5470] px-4 py-2 text-sm font-medium text-white hover:bg-[#09455c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Sign in
                  </button>
                </div>
              ))}
            </div>
          </section>
        </main>
      ) : (
        <>
          {/* Tab Navigation */}
          <div className="border-b border-gray-200 bg-white">
            <nav
              aria-label="PolicyDesk sections"
              role="tablist"
              className="mx-auto flex max-w-[700px] gap-6 px-4"
            >
              {(
                [
                  { key: 'ask', label: 'Ask' },
                  { key: 'helpdesk', label: 'Helpdesk' },
                  { key: 'mydata', label: 'My data' },
                ] as const
              ).map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    role="tab"
                    type="button"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.key)}
                    className={`min-h-[44px] border-b-2 px-1 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b5470] ${
                      isActive
                        ? 'border-[#0b5470] text-[#0b5470]'
                        : 'border-transparent text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Main Content Container */}
          <main className="mx-auto max-w-[700px] px-4 py-6 space-y-4">
            {/* ASK TAB */}
            {activeTab === 'ask' && (
              <>
                <section className="rounded border border-gray-200 bg-white p-5">
                  <h1 className="text-base font-semibold text-gray-900">
                    Ask about company policy
                  </h1>

                  <form onSubmit={handleAskSubmit} className="mt-4">
                    <label
                      htmlFor="policy-question"
                      className="block text-sm font-medium text-gray-800"
                    >
                      Your question
                    </label>
                    <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                      <input
                        id="policy-question"
                        type="text"
                        value={questionInput}
                        onChange={(e) => {
                          setQuestionInput(e.target.value);
                          if (validationError) setValidationError(null);
                        }}
                        placeholder="Ask about leave, conduct, or workplace policies..."
                        className="min-h-[40px] flex-1 rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#0b5470] focus:outline-none focus:ring-1 focus:ring-[#0b5470]"
                      />
                      <button
                        type="submit"
                        className="min-h-[40px] rounded bg-[#0b5470] px-5 py-2 text-sm font-medium text-white hover:bg-[#09455c] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b5470]"
                      >
                        Ask
                      </button>
                    </div>

                    {validationError && (
                      <p className="mt-2 text-xs text-red-700" role="alert">
                        {validationError}
                      </p>
                    )}
                  </form>

                  <p className="mt-3 text-xs leading-relaxed text-gray-500">
                    Answers are written by software from your documents and can be wrong. Check the source before acting. Do not type personal details.
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-gray-100 pt-3 text-xs text-gray-500">
                    <span>Examples:</span>
                    <button
                      type="button"
                      onClick={() =>
                        handleSampleQuestion('How many days of annual leave do I get?')
                      }
                      className="text-[#0b5470] hover:underline cursor-pointer"
                    >
                      Annual leave
                    </button>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() =>
                        handleSampleQuestion('What are the core hours for remote work?')
                      }
                      className="text-[#0b5470] hover:underline cursor-pointer"
                    >
                      Remote work
                    </button>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() =>
                        handleSampleQuestion('What are the salary bands for L4 engineers?')
                      }
                      className="text-[#0b5470] hover:underline cursor-pointer"
                    >
                      Salary bands (HR only)
                    </button>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() =>
                        handleSampleQuestion('Can I bring my dog to the office?')
                      }
                      className="text-[#0b5470] hover:underline cursor-pointer"
                    >
                      Office pets (not in docs)
                    </button>
                  </div>
                </section>

                {/* Card 2: Answer (shown after clicking Ask) */}
                {askResult && (
                  <section
                    aria-live="polite"
                    className="rounded border border-gray-200 bg-white p-5"
                  >
                    <h2 className="text-base font-semibold text-gray-900">
                      Answer
                    </h2>

                    {askResult.status === 'answered' && (
                      <>
                        <p className="mt-2.5 text-sm leading-relaxed text-gray-800">
                          {askResult.answerText}
                        </p>

                        <div className="mt-4">
                          <h3 className="text-sm font-semibold text-gray-900">
                            Sources
                          </h3>
                          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-gray-700">
                            {askResult.sources.map((src) => (
                              <li key={src.index}>{src.label}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-gray-100 pt-4">
                          <span className="text-sm text-gray-700">
                            Was this useful?
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleFeedback('yes')}
                              aria-pressed={feedbackGiven === 'yes'}
                              className={`min-h-[36px] rounded border px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                feedbackGiven === 'yes'
                                  ? 'border-[#0b5470] bg-[#0b5470] text-white'
                                  : 'border-gray-300 bg-white text-gray-800 hover:bg-gray-50'
                              }`}
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFeedback('no')}
                              aria-pressed={feedbackGiven === 'no'}
                              className={`min-h-[36px] rounded border px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                feedbackGiven === 'no'
                                  ? 'border-[#0b5470] bg-[#0b5470] text-white'
                                  : 'border-gray-300 bg-white text-gray-800 hover:bg-gray-50'
                              }`}
                            >
                              No
                            </button>
                          </div>
                          {feedbackGiven && (
                            <span className="text-xs text-gray-600">
                              Feedback recorded.
                            </span>
                          )}
                        </div>
                      </>
                    )}

                    {askResult.status === 'restricted' && (
                      <div className="mt-2.5 space-y-2">
                        <p className="text-sm leading-relaxed text-gray-800">
                          {askResult.message}
                        </p>
                        <p className="text-xs text-gray-500">
                          Signed-in department: {currentUser.department}. Contact HR directly if you require access.
                        </p>
                      </div>
                    )}

                    {askResult.status === 'not_found' && (
                      <div className="mt-2.5 space-y-3">
                        <p className="text-sm font-medium text-gray-900">
                          Not found in the policy documents
                        </p>
                        <p className="text-xs text-gray-500">
                          No matching policy section was found, so the AI model was not called and nothing was generated from outside your documents.
                        </p>
                        <div>
                          <button
                            type="button"
                            onClick={() =>
                              handleRaiseTicketFromAsk(askResult.question)
                            }
                            className="min-h-[40px] rounded bg-[#0b5470] px-4 py-2 text-sm font-medium text-white hover:bg-[#09455c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Raise a Helpdesk ticket
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                )}
              </>
            )}

            {/* HELPDESK TAB */}
            {activeTab === 'helpdesk' && (
              <>
                <section className="rounded border border-gray-200 bg-white p-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h1 className="text-base font-semibold text-gray-900">
                      Draft Helpdesk ticket
                    </h1>
                    <span className="text-xs text-gray-500">
                      Nothing is created until you click Confirm
                    </span>
                  </div>

                  {/* Optional quick re-draft bar */}
                  <form
                    onSubmit={handleGenerateDraft}
                    className="mt-3 flex flex-col gap-2 border-b border-gray-100 pb-4 sm:flex-row"
                  >
                    <input
                      type="text"
                      value={draftTopicInput}
                      onChange={(e) => setDraftTopicInput(e.target.value)}
                      placeholder="Type a topic to have the assistant draft a new ticket..."
                      aria-label="Topic for ticket draft"
                      className="min-h-[40px] flex-1 rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#0b5470] focus:outline-none focus:ring-1 focus:ring-[#0b5470]"
                    />
                    <button
                      type="submit"
                      className="min-h-[40px] rounded border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Draft ticket
                    </button>
                  </form>

                  {/* Draft Preview & Confirmation (FR-04) */}
                  <div className="mt-4 space-y-3">
                    <div>
                      <label
                        htmlFor="draft-title"
                        className="block text-sm font-medium text-gray-800"
                      >
                        Title
                      </label>
                      <input
                        id="draft-title"
                        type="text"
                        value={draftTicket.title}
                        disabled={draftTicket.confirmedTicketId !== null}
                        onChange={(e) =>
                          setDraftTicket((prev) => ({
                            ...prev,
                            title: e.target.value,
                          }))
                        }
                        className="mt-1 min-h-[40px] w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 disabled:bg-gray-50 disabled:text-gray-600 focus:border-[#0b5470] focus:outline-none focus:ring-1 focus:ring-[#0b5470]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="draft-description"
                        className="block text-sm font-medium text-gray-800"
                      >
                        Description
                      </label>
                      <textarea
                        id="draft-description"
                        rows={4}
                        value={draftTicket.description}
                        disabled={draftTicket.confirmedTicketId !== null}
                        onChange={(e) =>
                          setDraftTicket((prev) => ({
                            ...prev,
                            description: e.target.value,
                          }))
                        }
                        className="mt-1 w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 disabled:bg-gray-50 disabled:text-gray-600 focus:border-[#0b5470] focus:outline-none focus:ring-1 focus:ring-[#0b5470]"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={handleConfirmTicket}
                        disabled={
                          draftTicket.confirmedTicketId !== null ||
                          !draftTicket.title.trim() ||
                          !draftTicket.description.trim()
                        }
                        className="min-h-[40px] rounded bg-[#0b5470] px-5 py-2 text-sm font-medium text-white hover:bg-[#09455c] disabled:bg-gray-300 disabled:text-gray-600 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {draftTicket.confirmedTicketId ? 'Confirmed' : 'Confirm'}
                      </button>

                      {draftTicket.confirmedTicketId ? (
                        <div className="flex flex-wrap items-center gap-3 text-sm">
                          <span className="font-medium text-gray-800 tabular-nums">
                            Ticket {draftTicket.confirmedTicketId} created.
                          </span>
                          <button
                            type="button"
                            onClick={handleStartNewDraft}
                            className="text-sm text-[#0b5470] underline underline-offset-2 hover:text-[#09455c] cursor-pointer"
                          >
                            Draft another ticket
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-500">
                          Draft only — not submitted yet.
                        </span>
                      )}
                    </div>
                  </div>
                </section>

                <section className="rounded border border-gray-200 bg-white p-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-base font-semibold text-gray-900">
                      Submitted tickets
                    </h2>
                    <span className="text-xs text-gray-500 tabular-nums">
                      {userTickets.length}{' '}
                      {userTickets.length === 1 ? 'ticket' : 'tickets'}
                    </span>
                  </div>

                  {userTickets.length === 0 ? (
                    <p className="mt-3 text-sm text-gray-600">
                      No tickets created yet. Review the draft above and click Confirm to submit one.
                    </p>
                  ) : (
                    <ul className="mt-3 divide-y divide-gray-200 border-t border-gray-200">
                      {userTickets.map((ticket) => (
                        <li key={ticket.id} className="py-3.5">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="text-sm font-semibold text-gray-900">
                              <span className="font-mono tabular-nums text-[#0b5470]">
                                {ticket.id}
                              </span>{' '}
                              {ticket.title}
                            </span>
                            <span className="text-xs text-gray-500 tabular-nums">
                              {ticket.status} · {ticket.createdAt}
                            </span>
                          </div>
                          <p className="mt-1 whitespace-pre-line text-sm text-gray-700">
                            {ticket.description}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </>
            )}

            {/* MY DATA TAB */}
            {activeTab === 'mydata' && (
              <>
                <section className="rounded border border-gray-200 bg-white p-5">
                  <h1 className="text-base font-semibold text-gray-900">
                    Your account and document access
                  </h1>

                  <dl className="mt-3 grid grid-cols-1 gap-2 border-t border-gray-100 pt-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-gray-500">Signed in as</dt>
                      <dd className="font-medium text-gray-900">
                        {currentUser.name} ({currentUser.email})
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-gray-500">
                        Department & role
                      </dt>
                      <dd className="font-medium text-gray-900">
                        {currentUser.department} · {currentUser.roleLabel}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-4 border-t border-gray-100 pt-4">
                    <h2 className="text-sm font-semibold text-gray-900">
                      Policy documents in workspace
                    </h2>
                    <ul className="mt-2 divide-y divide-gray-100 text-sm">
                      {POLICY_DOCUMENTS.map((doc) => {
                        const accessible = canAccessDocument(doc, currentUser);
                        return (
                          <li
                            key={doc.id}
                            className="flex flex-wrap items-center justify-between gap-2 py-2"
                          >
                            <div>
                              <span className="font-medium text-gray-900">
                                {doc.title}
                              </span>
                              <span className="ml-2 text-xs text-gray-500">
                                {doc.access === 'general'
                                  ? 'General (all departments)'
                                  : `Restricted (${doc.allowedDepartments.join(', ')})`}
                              </span>
                            </div>
                            <span
                              className={`text-xs font-medium ${
                                accessible ? 'text-[#0b5470]' : 'text-gray-500'
                              }`}
                            >
                              {accessible ? 'Accessible' : 'No access'}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </section>

                <section className="rounded border border-gray-200 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-gray-900">
                      Session questions and feedback
                    </h2>
                    {userHistory.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearHistory}
                        className="text-xs font-medium text-[#0b5470] underline underline-offset-2 hover:text-[#09455c] cursor-pointer"
                      >
                        Clear history
                      </button>
                    )}
                  </div>

                  {userHistory.length === 0 ? (
                    <p className="mt-3 text-sm text-gray-600">
                      No policy questions asked in this session yet.
                    </p>
                  ) : (
                    <ul className="mt-3 divide-y divide-gray-200 border-t border-gray-200">
                      {userHistory.map((item) => (
                        <li key={item.id} className="py-3">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="text-sm font-medium text-gray-900">
                              {item.question}
                            </span>
                            <span className="text-xs text-gray-500 tabular-nums">
                              {item.status === 'answered'
                                ? 'Answered'
                                : item.status === 'restricted'
                                ? 'Access denied'
                                : 'Not found'}{' '}
                              · {item.timestamp}
                            </span>
                          </div>
                          {item.sources.length > 0 && (
                            <p className="mt-1 text-xs text-gray-600">
                              Sources: {item.sources.join(', ')}
                            </p>
                          )}
                          <p className="mt-1 text-xs text-gray-500">
                            Useful:{' '}
                            {item.useful === 'yes'
                              ? 'Yes'
                              : item.useful === 'no'
                              ? 'No'
                              : 'Not rated'}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </>
            )}
          </main>
        </>
      )}
    </div>
  );
}
