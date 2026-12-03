export type Department = 'Engineering' | 'HR';

export interface User {
  id: string;
  name: string;
  email: string;
  roleLabel: string;
  department: Department;
}

export interface PolicySection {
  id: string;
  title: string;
  content: string;
  directAnswer?: string;
  keywords: string[];
}

export interface PolicyDocument {
  id: string;
  title: string;
  access: 'general' | 'department';
  allowedDepartments: Department[];
  sections: PolicySection[];
}

export interface SourceCitation {
  index: number;
  documentTitle: string;
  sectionTitle: string;
  label: string;
}

export type AskResult =
  | {
      status: 'answered';
      question: string;
      answerText: string;
      sources: SourceCitation[];
      aiModelCalled: boolean;
    }
  | {
      status: 'restricted';
      question: string;
      message: string;
      aiModelCalled: false;
    }
  | {
      status: 'not_found';
      question: string;
      message: string;
      aiModelCalled: false;
    };

export interface QuestionHistoryEntry {
  id: string;
  question: string;
  status: AskResult['status'];
  answerPreview: string;
  sources: string[];
  useful: 'yes' | 'no' | null;
  timestamp: string;
}

export interface DraftTicket {
  draftId: string;
  title: string;
  description: string;
  sourceQuestion?: string;
  confirmedTicketId: string | null;
}

export interface Ticket {
  id: string;
  title: string;
  description: string;
  status: 'Open';
  requesterEmail: string;
  createdAt: string;
}
