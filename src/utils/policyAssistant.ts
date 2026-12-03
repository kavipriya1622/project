import { POLICY_DOCUMENTS } from '../data/sampleData';
import {
  AskResult,
  DraftTicket,
  PolicyDocument,
  PolicySection,
  SourceCitation,
  User,
} from '../types';

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'about',
  'can',
  'company',
  'do',
  'does',
  'for',
  'from',
  'get',
  'how',
  'i',
  'if',
  'in',
  'is',
  'it',
  'many',
  'me',
  'much',
  'my',
  'of',
  'on',
  'or',
  'our',
  'policy',
  'policies',
  'please',
  'tell',
  'the',
  'there',
  'this',
  'to',
  'what',
  'when',
  'where',
  'who',
  'with',
  'you',
  'your',
]);

const SYNONYMS: Record<string, string[]> = {
  vacation: ['annual', 'leave', 'pto'],
  pto: ['annual', 'leave'],
  wfh: ['remote', 'hybrid'],
  telecommute: ['remote', 'hybrid'],
  maternity: ['parental', 'leave'],
  paternity: ['parental', 'leave'],
  pay: ['salary', 'compensation', 'band'],
  wage: ['salary', 'compensation', 'band'],
  wages: ['salary', 'compensation', 'band'],
  salaries: ['salary', 'band', 'bands'],
  compensation: ['salary', 'band', 'bands'],
  raise: ['compensation', 'review', 'salary'],
  bribe: ['gift', 'gifts', 'hospitality'],
  bribes: ['gift', 'gifts', 'hospitality'],
  ill: ['sick', 'leave'],
  illness: ['sick', 'leave'],
  doctor: ['sick', 'medical'],
  moonlight: ['conflicts', 'outside', 'employment'],
  moonlighting: ['conflicts', 'outside', 'employment'],
  nda: ['confidentiality', 'data'],
};

interface ScoredSection {
  doc: PolicyDocument;
  section: PolicySection;
  score: number;
  hasAccess: boolean;
}

function tokenize(text: string): string[] {
  const raw = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));

  const expanded = new Set<string>();
  for (const token of raw) {
    expanded.add(token);
    if (token.endsWith('s') && token.length > 3) {
      expanded.add(token.slice(0, -1));
    }
    const mapped = SYNONYMS[token];
    if (mapped) {
      for (const m of mapped) {
        expanded.add(m);
      }
    }
  }
  return Array.from(expanded);
}

export function canAccessDocument(doc: PolicyDocument, user: User): boolean {
  if (doc.access === 'general') {
    return true;
  }
  return doc.allowedDepartments.includes(user.department);
}

function scoreSection(queryTokens: string[], rawQuery: string, doc: PolicyDocument, section: PolicySection): number {
  const normalizedQuery = rawQuery.toLowerCase().trim();
  const titleLower = section.title.toLowerCase();
  const docTitleLower = doc.title.toLowerCase();
  const contentLower = section.content.toLowerCase();

  let score = 0;

  if (normalizedQuery.includes(titleLower)) {
    score += 6;
  }
  if (normalizedQuery.includes(docTitleLower)) {
    score += 3;
  }

  for (const kw of section.keywords) {
    if (kw.includes(' ') && normalizedQuery.includes(kw)) {
      score += 4;
    }
  }

  for (const token of queryTokens) {
    if (section.keywords.includes(token)) {
      score += 3;
    } else if (titleLower.includes(token)) {
      score += 2.5;
    } else if (contentLower.includes(token)) {
      score += 1.5;
    } else if (docTitleLower.includes(token)) {
      score += 1;
    }
  }

  return score;
}

export function answerPolicyQuestion(question: string, user: User): AskResult {
  const trimmed = question.trim();
  const normalized = trimmed.toLowerCase();
  const queryTokens = tokenize(trimmed);

  // Score all sections across all documents first so we can detect restricted matches (FR-02).
  const scored: ScoredSection[] = [];
  for (const doc of POLICY_DOCUMENTS) {
    const hasAccess = canAccessDocument(doc, user);
    for (const section of doc.sections) {
      const score = scoreSection(queryTokens, trimmed, doc, section);
      if (score > 0) {
        scored.push({ doc, section, score, hasAccess });
      }
    }
  }

  scored.sort((a, b) => b.score - a.score);

  const RELEVANCE_THRESHOLD = 3;
  const topOverall = scored[0];

  if (!topOverall || topOverall.score < RELEVANCE_THRESHOLD) {
    // FR-03: Nothing relevant found -> do not call AI model, offer ticket.
    return {
      status: 'not_found',
      question: trimmed,
      message: 'Not found in the policy documents.',
      aiModelCalled: false,
    };
  }

  // Check if the best-matching document is restricted and inaccessible to this user (FR-02).
  const topAccessible = scored.find((item) => item.hasAccess && item.score >= RELEVANCE_THRESHOLD);
  if (!topOverall.hasAccess && (!topAccessible || topOverall.score >= topAccessible.score)) {
    const allowedDepts = topOverall.doc.allowedDepartments.join(', ');
    return {
      status: 'restricted',
      question: trimmed,
      message: `You do not have access to this policy document (restricted to ${allowedDepts}). No information from it can be shown.`,
      aiModelCalled: false,
    };
  }

  // Build grounded answer solely from accessible matching sections (FR-01).
  const accessibleMatches = scored
    .filter((item) => item.hasAccess && item.score >= RELEVANCE_THRESHOLD)
    .filter((item, idx, arr) => idx === 0 || item.score >= arr[0].score * 0.75)
    .slice(0, 2);

  if (accessibleMatches.length === 0) {
    return {
      status: 'not_found',
      question: trimmed,
      message: 'Not found in the policy documents.',
      aiModelCalled: false,
    };
  }

  const isExactAnnualLeaveDaysQuery =
    normalized.includes('annual leave') &&
    (normalized.includes('how many days') || normalized.includes('days of annual leave'));

  const sources: SourceCitation[] = [];
  const answerParts: string[] = [];

  accessibleMatches.forEach((match, idx) => {
    const citationIndex = idx + 1;
    sources.push({
      index: citationIndex,
      documentTitle: match.doc.title,
      sectionTitle: match.section.title,
      label: `[${citationIndex}] ${match.doc.title}: ${match.section.title}`,
    });

    const text =
      idx === 0 && isExactAnnualLeaveDaysQuery && match.section.directAnswer
        ? match.section.directAnswer
        : match.section.content;

    answerParts.push(`${text} [${citationIndex}]`);
  });

  return {
    status: 'answered',
    question: trimmed,
    answerText: answerParts.join(' '),
    sources,
    aiModelCalled: false,
  };
}

export function createTicketDraftFromQuestion(question: string): DraftTicket {
  const cleanQuestion = question.trim();
  const shortSummary =
    cleanQuestion.length > 64 ? `${cleanQuestion.slice(0, 61).trimEnd()}...` : cleanQuestion;

  return {
    draftId: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: cleanQuestion ? `Policy inquiry: ${shortSummary}` : 'Policy clarification request',
    description: cleanQuestion
      ? `Employee question not covered in available policy documents:\n"${cleanQuestion}"\n\nPlease clarify the applicable company policy.`
      : 'Please provide clarification on the applicable company policy.',
    sourceQuestion: cleanQuestion || undefined,
    confirmedTicketId: null,
  };
}
