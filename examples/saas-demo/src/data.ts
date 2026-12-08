// Mock data for the SaaS demo. Not part of Pharos — just fixtures the
// consumer app composes the components around.

export interface Member {
  id: string;
  name: string;
  email: string;
  role: 'Admin' | 'Editor' | 'Viewer';
}

export const MEMBERS: Member[] = [
  { id: '1', name: 'Ada Lovelace', email: 'ada@nimbus.io', role: 'Admin' },
  { id: '2', name: 'Alan Turing', email: 'alan@nimbus.io', role: 'Editor' },
  { id: '3', name: 'Grace Hopper', email: 'grace@nimbus.io', role: 'Viewer' },
  { id: '4', name: 'Katherine Johnson', email: 'katherine@nimbus.io', role: 'Editor' },
  // A long name, the kind that has to wrap in a breadcrumb on a phone.
  { id: '5', name: 'Maria Salomea Skłodowska-Curie', email: 'maria@nimbus.io', role: 'Editor' },
];

/** Who can open a member's page: admins and editors. Viewers see only their own projects. */
export function canOpenMemberPages(role: Member['role']): boolean {
  return role !== 'Viewer';
}

/** The projects each member works on, by member id. */
export const PROJECTS_BY_MEMBER: Record<Member['id'], string[]> = {
  '1': ['Q3 roadmap', 'Design review'],
  '2': ['Design review', 'Platform migration'],
  '3': ['Q3 roadmap'],
  '4': ['Platform migration', 'Mission planning dashboard'],
  '5': ['Radiation safety guidelines for the research laboratories'],
};

/** What a person stops reaching when they leave the workspace — long on purpose. */
export const WORKSPACE_ACCESS = [
  'The Q3 roadmap project and its milestones',
  'The design review project and its comments',
  'The platform migration project and its runbooks',
  'The mission planning dashboard',
  'The competency taxonomy and its assessments',
  'Every report shared with the team',
  'The team directory and member pages',
  'Notifications about the projects you follow',
  'Files you uploaded to shared projects',
  'Invitations you sent that are still pending',
  'The workspace calendar and its reminders',
  'Billing and plan details, if you are an admin',
];

/** What the workspace export holds — long on purpose, like WORKSPACE_ACCESS. */
export const WORKSPACE_EXPORT = [
  'Every project, with its tasks and milestones',
  'Comments, with who wrote them and when',
  'Files attached to tasks, as links valid for seven days',
  'Custom fields, one column per field',
  'Time entries, with the task they belong to',
  'The team directory, without email addresses',
  'Reports shared with the team',
  'The competency taxonomy and its assessments',
  'Automations, by name, without their run history',
  'Integrations, by name, without their credentials',
  'The workspace calendar and its reminders',
  'Dates in UTC, written in ISO 8601',
];

/** Drafts deleted together from Settings — long, so the confirmation scrolls in a low window. */
export const DRAFTS = [
  'Q4 roadmap — first outline',
  'Onboarding guide for new editors',
  'Pricing page copy, version 3',
  'Release notes for the mobile app',
  'Customer interview notes, October',
  'Design review checklist',
  'Hiring plan for the platform team',
  'Incident report template',
  'Partner newsletter, November',
  'Accessibility audit summary',
  'Migration plan for the reports database',
  'Brand voice guidelines',
  'Support macros for billing questions',
  'Sprint retrospective, week 44',
  'Workshop agenda for the design sprint',
  'Security questionnaire answers',
  'Translation glossary for Spanish',
  'Data retention policy, draft',
];

/** The edge the export panel docks to, as the person chooses it on Settings. */
export const PANEL_SIDES = {
  top: 'Top',
  right: 'Right',
  bottom: 'Bottom',
  left: 'Left',
} as const;

export type PanelSide = keyof typeof PANEL_SIDES;

export const TIMEZONES = [
  'UTC',
  'Europe/Madrid',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
  'Asia/Tokyo',
  // As long as the real-world labels that made options get cut off.
  '(GMT-06:00) America/Mexico_City — Central Standard Time (Mexico)',
];

/** Where a workspace keeps its data — chosen by its admin, read-only here. */
export const DATA_REGIONS = [
  'Europe (Frankfurt)',
  'United States (Virginia)',
  'Asia Pacific (Sydney)',
];

export const SKILLS = [
  'React',
  'TypeScript',
  'Design Systems',
  'Accessibility',
  'CSS',
  'Testing',
  'Node.js',
];

/**
 * Long on purpose: in a low window (a phone held sideways, a small laptop
 * window) the notifications popover has more than fits, so the harness proves
 * it stays on screen and scrolls its content (e2e/low-window.spec.ts).
 */
export const NOTIFICATIONS = [
  'Grace commented on “Q3 roadmap”.',
  'Alan invited you to “Design review”.',
  'Your export is ready to download.',
  'Margaret assigned you “Accessibility audit”.',
  'Linus replied to your comment on “Release notes”.',
  'The “Platform” project moved to In review.',
  'Barbara shared “Hiring plan” with the team.',
  'Your weekly report for the Design team is ready.',
  'Ken mentioned you in “Incident review, 2 December”.',
  'Two members accepted their invitation to Nimbus.',
  'Edsger requested your review on “Taxonomy changes”.',
  'Billing: your plan renews on 1 January.',
];

/**
 * The workspaces the signed-in person belongs to, offered in the account
 * menu. Long on purpose, like {@link NOTIFICATIONS}: the account menu has more
 * rows than a low window can show, so it must scroll inside itself.
 */
export const WORKSPACES = [
  'Nimbus',
  'Nimbus Labs',
  'Design guild',
  'Infrastructure',
  'Growth squad',
  'Research',
  'Customer success',
  'Hiring committee',
  'Security council',
  'Docs and handbook',
] as const;

export type Workspace = (typeof WORKSPACES)[number];

/** Topics of this quarter's projects — content identity, so accent Badges. */
export const PROJECT_TOPICS = ['Design', 'Platform', 'Growth'];

/** Badge tone per role — maps to Pharos Badge `variant` values. */
export const ROLE_TONE: Record<Member['role'], 'info' | 'success' | 'secondary'> = {
  Admin: 'info',
  Editor: 'success',
  Viewer: 'secondary',
};

export function initials(value: string): string {
  const parts = value.trim().split(/\s+/);
  return parts
    .map((p) => p.charAt(0))
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

/** Who did something in the Dashboard's recent activity. */
export type ActivityAuthor =
  /** A member of the team, named and linked to their page. */
  | { kind: 'member'; memberId: Member['id'] }
  /** The signed-in person, whose own actions are shown as theirs. */
  | { kind: 'you' };

/** One entry of the Dashboard's recent activity: who did what. */
export interface ActivityEntry {
  id: string;
  author: ActivityAuthor;
  action: string;
}

/**
 * The team's recent activity, oldest first: new entries arrive at the end, as
 * in a log — long on purpose, so its zone scrolls.
 */
export const RECENT_ACTIVITY: ActivityEntry[] = [
  { id: 'a1', author: { kind: 'member', memberId: '1' }, action: 'created the workspace' },
  { id: 'a2', author: { kind: 'member', memberId: '2' }, action: 'opened Platform migration' },
  {
    id: 'a3',
    author: { kind: 'member', memberId: '5' },
    action: 'started the guidelines for the research laboratories',
  },
  {
    id: 'a4',
    author: { kind: 'member', memberId: '3' },
    action: 'shared the Q3 roadmap with the design guild',
  },
  {
    id: 'a5',
    author: { kind: 'member', memberId: '4' },
    action: 'renamed a milestone in Mission planning dashboard',
  },
  {
    id: 'a6',
    author: { kind: 'member', memberId: '1' },
    action: 'invited a new editor to the workspace',
  },
  {
    id: 'a7',
    author: { kind: 'member', memberId: '2' },
    action: 'closed four tasks in Platform migration',
  },
  {
    id: 'a8',
    author: { kind: 'member', memberId: '5' },
    action: 'uploaded the radiation safety checklist',
  },
  { id: 'a9', author: { kind: 'member', memberId: '3' }, action: 'commented on Design review' },
  {
    id: 'a10',
    author: { kind: 'member', memberId: '4' },
    action: 'added three milestones to Mission planning dashboard',
  },
  { id: 'a11', author: { kind: 'member', memberId: '1' }, action: 'approved the Q3 roadmap' },
  {
    id: 'a12',
    author: { kind: 'member', memberId: '2' },
    action: 'moved Platform migration to review',
  },
];
