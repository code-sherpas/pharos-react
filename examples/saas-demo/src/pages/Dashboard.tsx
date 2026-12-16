import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ScrollArea,
  Separator,
  Stat,
  StatGroup,
  StatLabel,
  StatValue,
} from '@code-sherpas/pharos-react';
import { MEMBERS, PROJECT_TOPICS, initials, type ActivityEntry } from '../data';
import { InviteDialog, type SentInvite } from '../components/InviteDialog';
import { TeamLink, type TeamView } from '../components/TeamLink';

interface DashboardPageProps {
  user: string;
  /** Whether the signed-in person may open a member's page: each name is then a link to it. */
  canOpenMember: boolean;
  onNavigate: (view: TeamView) => void;
  /** The team's recent activity, oldest first; the Shell keeps it across pages. */
  activity: ActivityEntry[];
  /** Records an invite the person sent, at the end of the activity. */
  onInvite: (invite: SentInvite) => void;
}

/** Figures as the page's locale writes them, the way a consumer formats a `StatValue`. */
const formatCount = new Intl.NumberFormat('en').format;

/** The plural category of a figure in the page's locale, as a message format picks it. */
const pluralOf = new Intl.PluralRules('en').select.bind(new Intl.PluralRules('en')) as (
  count: number,
) => 'one' | 'other';

/** What the team's size counts, by plural category (English has two). */
const MEMBERS_LABEL = { one: 'member', other: 'members' } as const;

function memberName(memberId: string): string {
  return MEMBERS.find((member) => member.id === memberId)?.name ?? 'A former member';
}

interface ActivityEntryProps {
  entry: ActivityEntry;
  canOpenMember: boolean;
  onNavigate: (view: TeamView) => void;
}

/** Who did it — a link to the member's page for whoever may open it, or "You" — and what. */
function ActivityEntryItem({ entry, canOpenMember, onNavigate }: ActivityEntryProps) {
  const { author } = entry;
  let who;
  switch (author.kind) {
    case 'you':
      who = <strong>You</strong>;
      break;
    case 'member':
      who = canOpenMember ? (
        <TeamLink
          className="text-link"
          to={{ kind: 'member', memberId: author.memberId }}
          onNavigate={onNavigate}
        >
          {memberName(author.memberId)}
        </TeamLink>
      ) : (
        <strong>{memberName(author.memberId)}</strong>
      );
      break;
  }
  return (
    <li>
      {who} {entry.action}
    </li>
  );
}

/**
 * Overview screen: Cards whose figures are Pharos Stats — one with a status
 * Badge, a StatGroup of open tasks, and the team's size as a Stat that links
 * to the team — the projects' topic tags in
 * the brand accent (content identity, not state), an AvatarGroup of the team,
 * and the team's recent activity in a zone of fixed height that scrolls inside
 * it (ScrollArea), each name a link to the member's page for whoever may open
 * it. The activity runs oldest first, so what happens now — an invite sent —
 * arrives at its end, below whatever the person is reading: the zone does not
 * move, and its bottom shadow says there is more. Keeps the user email visible
 * (the auth smoke test asserts it).
 */
export function DashboardPage({
  user,
  canOpenMember,
  onNavigate,
  activity,
  onInvite,
}: DashboardPageProps) {
  return (
    <section className="dashboard">
      <div className="page-head">
        <h1>Dashboard</h1>
        <InviteDialog onInvite={onInvite} />
      </div>
      <p>
        Welcome back, <strong>{user}</strong>.
      </p>

      <div className="card-grid">
        <Card>
          <CardHeader>
            <CardTitle>Projects</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="stat-with-status">
              <Stat>
                <StatValue>{formatCount(3)}</StatValue>
                <StatLabel>active this quarter</StatLabel>
              </Stat>
              <Badge variant="success">On track</Badge>
            </div>
            <ul className="project-topics" aria-label="Project topics">
              <li>
                <Badge variant="accent">Q3 plan</Badge>
              </li>
              {PROJECT_TOPICS.map((topic) => (
                <li key={topic}>
                  <Badge variant="accent-soft">{topic}</Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle id="open-tasks-title">Open tasks</CardTitle>
            <CardDescription>Across all projects</CardDescription>
          </CardHeader>
          <CardContent>
            <StatGroup aria-labelledby="open-tasks-title">
              <Stat>
                <StatValue>{formatCount(12)}</StatValue>
                <StatLabel>open</StatLabel>
              </Stat>
              <Stat>
                <StatValue>{formatCount(4)}</StatValue>
                <StatLabel>due this week</StatLabel>
              </Stat>
            </StatGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Team</CardTitle>
          </CardHeader>
          <CardContent className="team-content">
            {/* The count leads to what it counts: the team's list, through the
                app's router link, the way a consumer hands it to `render`. */}
            <Stat render={<TeamLink to={{ kind: 'list' }} onNavigate={onNavigate} />}>
              <StatValue>{formatCount(MEMBERS.length)}</StatValue>
              <StatLabel>{MEMBERS_LABEL[pluralOf(MEMBERS.length)]}</StatLabel>
            </Stat>
            <AvatarGroup max={3}>
              {MEMBERS.map((m) => (
                <Avatar key={m.id} aria-label={m.name}>
                  <AvatarFallback>{initials(m.name)}</AvatarFallback>
                </Avatar>
              ))}
            </AvatarGroup>
          </CardContent>
        </Card>
      </div>

      <Card className="activity">
        <CardHeader>
          <CardTitle>
            <h2 id="recent-activity-title" className="activity-title">
              Recent activity
            </h2>
          </CardTitle>
          <CardDescription>Oldest first, newest at the end</CardDescription>
        </CardHeader>
        <CardContent className="activity-content">
          <ScrollArea aria-labelledby="recent-activity-title" className="activity-zone">
            <ol className="activity-list">
              {activity.map((entry) => (
                <ActivityEntryItem
                  key={entry.id}
                  entry={entry}
                  canOpenMember={canOpenMember}
                  onNavigate={onNavigate}
                />
              ))}
            </ol>
          </ScrollArea>
        </CardContent>
      </Card>

      <Separator />
      <p>Everything your team is shipping, in one place.</p>
    </section>
  );
}
