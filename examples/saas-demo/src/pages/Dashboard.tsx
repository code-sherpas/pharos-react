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
} from '@code-sherpas/pharos-react';
import { useState } from 'react';
import { MEMBERS, PROJECT_TOPICS, RECENT_ACTIVITY, initials, type ActivityEntry } from '../data';
import { InviteDialog, type SentInvite } from '../components/InviteDialog';
import { TeamLink, type TeamView } from '../components/TeamLink';

interface DashboardPageProps {
  user: string;
  /** Whether the signed-in person may open a member's page: each name is then a link to it. */
  canOpenMember: boolean;
  onNavigate: (view: TeamView) => void;
}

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
 * Overview screen: stat Cards with status Badges, the projects' topic tags in
 * the brand accent (content identity, not state), an AvatarGroup of the team,
 * and the team's recent activity in a zone of fixed height that scrolls inside
 * it (ScrollArea), each name a link to the member's page for whoever may open
 * it. The activity runs oldest first, so what happens now — an invite sent —
 * arrives at its end, below whatever the person is reading: the zone does not
 * move, and its bottom shadow says there is more. Keeps the user email visible
 * (the auth smoke test asserts it).
 */
export function DashboardPage({ user, canOpenMember, onNavigate }: DashboardPageProps) {
  const [activity, setActivity] = useState(RECENT_ACTIVITY);

  function recordInvite(invite: SentInvite) {
    setActivity(function withInvite(current) {
      const entry: ActivityEntry = {
        id: `a${current.length + 1}`,
        author: { kind: 'you' },
        action: `invited ${invite.email} as ${invite.role}`,
      };
      return [...current, entry];
    });
  }

  return (
    <section className="dashboard">
      <div className="page-head">
        <h1>Dashboard</h1>
        <InviteDialog onInvite={recordInvite} />
      </div>
      <p>
        Welcome back, <strong>{user}</strong>.
      </p>

      <div className="card-grid">
        <Card>
          <CardHeader>
            <CardTitle>Projects</CardTitle>
            <CardDescription>Active this quarter</CardDescription>
          </CardHeader>
          <CardContent>
            <span className="stat">3</span> <Badge variant="success">On track</Badge>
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
            <CardTitle>Open tasks</CardTitle>
            <CardDescription>Across all projects</CardDescription>
          </CardHeader>
          <CardContent>
            <span className="stat">12</span> <Badge variant="warning">4 due soon</Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Team</CardTitle>
            <CardDescription>{MEMBERS.length} members</CardDescription>
          </CardHeader>
          <CardContent>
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
