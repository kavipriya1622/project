import { PolicyDocument, User } from '../types';

export const SAMPLE_USERS: User[] = [
  {
    id: 'user-asha',
    name: 'Asha',
    email: 'asha@acme.example',
    roleLabel: 'employee',
    department: 'Engineering',
  },
  {
    id: 'user-hr',
    name: 'Meera',
    email: 'meera@acme.example',
    roleLabel: 'HR',
    department: 'HR',
  },
];

export const POLICY_DOCUMENTS: PolicyDocument[] = [
  {
    id: 'doc-leave-policy',
    title: 'Leave Policy',
    access: 'general',
    allowedDepartments: ['Engineering', 'HR'],
    sections: [
      {
        id: 'sec-annual-leave',
        title: 'Annual leave',
        directAnswer: 'Every employee gets 24 days of paid annual leave in a calendar year.',
        content:
          'Every employee gets 24 days of paid annual leave in a calendar year. Leave accrues at 2 days per month, and up to 5 unused days may be carried over into the next calendar year if used by March 31.',
        keywords: [
          'annual',
          'leave',
          'days',
          'vacation',
          'pto',
          'holiday',
          'paid',
          'carry',
          'carryover',
          'accrue',
          'time off',
        ],
      },
      {
        id: 'sec-sick-leave',
        title: 'Sick leave',
        content:
          'Employees receive up to 12 days of paid sick leave per calendar year. A medical certificate is required for absences exceeding 3 consecutive working days.',
        keywords: [
          'sick',
          'ill',
          'illness',
          'medical',
          'doctor',
          'certificate',
          'health',
          'unwell',
        ],
      },
      {
        id: 'sec-parental-leave',
        title: 'Parental leave',
        content:
          'Primary caregivers are entitled to 16 weeks of paid parental leave, and secondary caregivers receive 6 weeks of paid parental leave within 12 months of birth or adoption.',
        keywords: [
          'parental',
          'maternity',
          'paternity',
          'birth',
          'adoption',
          'baby',
          'child',
          'caregiver',
        ],
      },
      {
        id: 'sec-public-holidays',
        title: 'Public holidays',
        content:
          'Acme observes 10 company-wide public holidays each calendar year. The official holiday calendar is published by December 1 for the following year.',
        keywords: ['public', 'holiday', 'holidays', 'observance', 'calendar', 'bank holiday'],
      },
      {
        id: 'sec-requesting-leave',
        title: 'Requesting time off',
        content:
          'Planned annual leave of 3 or more consecutive days should be submitted at least 2 weeks in advance for manager approval.',
        keywords: ['request', 'requesting', 'notice', 'approval', 'manager', 'advance', 'apply'],
      },
    ],
  },
  {
    id: 'doc-code-of-conduct',
    title: 'Code of Conduct',
    access: 'general',
    allowedDepartments: ['Engineering', 'HR'],
    sections: [
      {
        id: 'sec-respect',
        title: 'Workplace respect',
        content:
          'All employees must maintain a respectful, inclusive, and harassment-free workplace across office locations, remote channels, and company events.',
        keywords: ['respect', 'harassment', 'conduct', 'behavior', 'behaviour', 'inclusive', 'ethics'],
      },
      {
        id: 'sec-remote-work',
        title: 'Remote and hybrid work',
        content:
          'Core collaboration hours are 10:00 AM to 4:00 PM local team time. Employees working remotely must maintain reliable internet access and join scheduled team meetings on video when requested.',
        keywords: ['remote', 'hybrid', 'wfh', 'home', 'hours', 'core hours', 'schedule', 'video'],
      },
      {
        id: 'sec-conflicts',
        title: 'Conflicts of interest',
        content:
          'Employees must disclose any outside employment, board membership, or financial interest in a vendor or competitor to Compliance before engaging.',
        keywords: ['conflict', 'interest', 'outside', 'employment', 'moonlighting', 'vendor', 'competitor'],
      },
      {
        id: 'sec-confidentiality',
        title: 'Confidentiality and data handling',
        content:
          'Company source code, customer records, and internal strategy documents must not be shared outside authorized Acme systems or discussed in public spaces.',
        keywords: ['confidential', 'confidentiality', 'data', 'secret', 'source code', 'nda', 'privacy'],
      },
      {
        id: 'sec-gifts',
        title: 'Gifts and hospitality',
        content:
          'Employees may not accept gifts, meals, or hospitality valued above $50 from vendors, partners, or prospective clients.',
        keywords: ['gift', 'gifts', 'hospitality', 'meals', 'bribe', 'vendor', 'client', '50'],
      },
    ],
  },
  {
    id: 'doc-salary-bands',
    title: 'Salary Bands',
    access: 'department',
    allowedDepartments: ['HR'],
    sections: [
      {
        id: 'sec-eng-bands',
        title: 'Engineering and Product bands',
        content:
          'Level L3 (Associate) base salary ranges from $95,000 to $118,000. Level L4 (Mid-level) ranges from $120,000 to $152,000. Level L5 (Senior) ranges from $155,000 to $195,000.',
        keywords: [
          'salary',
          'band',
          'bands',
          'pay',
          'compensation',
          'wage',
          'range',
          'l3',
          'l4',
          'l5',
          'engineer',
          'engineering',
          'level',
        ],
      },
      {
        id: 'sec-hr-bands',
        title: 'HR and Operations bands',
        content:
          'Level H2 (Specialist) base salary ranges from $78,000 to $96,000. Level H3 (Lead) ranges from $102,000 to $130,000.',
        keywords: ['salary', 'band', 'bands', 'pay', 'compensation', 'h2', 'h3', 'operations', 'specialist'],
      },
      {
        id: 'sec-comp-review',
        title: 'Annual compensation review',
        content:
          'Compensation reviews take place every April. Band adjustments require HR Compensation Committee sign-off and manager calibration.',
        keywords: ['compensation', 'salary', 'review', 'raise', 'increment', 'april', 'promotion', 'calibration'],
      },
      {
        id: 'sec-bonus',
        title: 'Equity and bonuses',
        content:
          'Annual performance bonuses range from 10% to 15% of base salary depending on level and company performance multipliers.',
        keywords: ['bonus', 'bonuses', 'equity', 'stock', 'variable', 'performance', 'pay', 'salary'],
      },
    ],
  },
];
