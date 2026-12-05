import {
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
  LanguagesIcon,
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@code-sherpas/pharos-react';
import { useEffect, useRef, useState } from 'react';
import { Bell, Check, FolderOpen, LogOut, Settings as SettingsIcon, Users } from 'lucide-react';
import { NOTIFICATIONS, WORKSPACES, initials, type Workspace } from '../data';
import { NewProjectSheet } from './NewProjectSheet';
import type { Page } from '../Shell';

interface TopBarProps {
  user: string;
  page: Page;
  onNavigate: (page: Page) => void;
  /** Opens the signed-in person's own projects; absent when they are not on the team. */
  onOpenOwnProjects?: () => void;
  onSignOut: () => void;
}

const LANGUAGES = ['English', 'Español', 'Français'] as const;
type Language = (typeof LANGUAGES)[number];

const NAV: { id: Page; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'team', label: 'Team' },
  { id: 'report', label: 'Report' },
  { id: 'taxonomy', label: 'Taxonomy' },
  { id: 'settings', label: 'Settings' },
];

/**
 * Composes four overlay/atom families in one bar: nav Buttons, a Popover
 * (notifications) triggered by an IconButton carrying a Badge count, and an
 * Avatar-in-IconButton DropdownMenu (account menu). This is where the harness
 * gets to stress overlay stacking, focus return and keyboard flows.
 *
 * It also publishes where it ends, as `--nimbus-topbar-bottom` on the root,
 * so the app's Toaster can sit below it through `offset` instead of over it.
 */
export function TopBar({ user, page, onNavigate, onOpenOwnProjects, onSignOut }: TopBarProps) {
  const bar = useRef<HTMLElement>(null);
  const [language, setLanguage] = useState<Language>('English');
  const [workspace, setWorkspace] = useState<Workspace>('Nimbus');
  useEffect(function publishWhereTheBarEnds() {
    const element = bar.current;
    if (element === null) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(function measure() {
      root.style.setProperty(
        '--nimbus-topbar-bottom',
        `${element.getBoundingClientRect().bottom}px`,
      );
    });
    observer.observe(element);
    return function forget() {
      observer.disconnect();
      root.style.removeProperty('--nimbus-topbar-bottom');
    };
  }, []);

  return (
    <header className="topbar" ref={bar}>
      <div className="topbar-brand">Nimbus</div>

      <nav className="topbar-nav" aria-label="Primary">
        {NAV.map((n) => (
          <Button
            key={n.id}
            intent={page === n.id ? 'secondary' : 'ghost'}
            size="sm"
            aria-current={page === n.id ? 'page' : undefined}
            onClick={() => onNavigate(n.id)}
          >
            {n.label}
          </Button>
        ))}
      </nav>

      <div className="topbar-actions">
        <NewProjectSheet />
        {/*
         * The interface-language picker: a Select opened from an IconButton
         * (SelectTrigger `render`). The IconButton carries the accessible name;
         * LanguagesIcon stays aria-hidden; no field chrome, no chevron.
         */}
        <Select
          value={language}
          onValueChange={function pickLanguage(next) {
            if (next !== null) setLanguage(next as Language);
          }}
        >
          <SelectTrigger render={<IconButton aria-label={`Language: ${language}`} />}>
            <LanguagesIcon />
          </SelectTrigger>
          <SelectContent align="end">
            {LANGUAGES.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="notif">
          <Popover>
            <PopoverTrigger
              render={
                <IconButton aria-label="Notifications">
                  <Bell size={18} aria-hidden="true" />
                </IconButton>
              }
            />
            <PopoverContent align="end">
              <PopoverTitle>Notifications</PopoverTitle>
              <ul className="notif-list">
                {NOTIFICATIONS.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
              <PopoverClose
                render={
                  <Button intent="ghost" size="sm">
                    Close
                  </Button>
                }
              />
            </PopoverContent>
          </Popover>
          <Badge variant="destructive" className="notif-count" aria-hidden="true">
            {NOTIFICATIONS.length}
          </Badge>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <IconButton aria-label="Account menu">
                <Avatar size="sm">
                  <AvatarFallback>{initials(user)}</AvatarFallback>
                </Avatar>
              </IconButton>
            }
          />
          <DropdownMenuContent align="end">
            {/*
             * DropdownMenuLabel wraps Base UI's Menu.GroupLabel, which must
             * live inside a DropdownMenuGroup (Menu.Group) — it reads the
             * group context to wire aria-labelledby. Using the label on its
             * own throws "MenuGroupRootContext is missing" at open time.
             */}
            <DropdownMenuGroup>
              <DropdownMenuLabel>Signed in as {user}</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => onNavigate('settings')}>
                <SettingsIcon size={16} aria-hidden="true" /> Settings
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onNavigate('team')}>
                <Users size={16} aria-hidden="true" /> Team
              </DropdownMenuItem>
              {onOpenOwnProjects && (
                <DropdownMenuItem onClick={onOpenOwnProjects}>
                  <FolderOpen size={16} aria-hidden="true" /> Your projects
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            {/*
             * The workspaces the person belongs to: more rows than a low
             * window can show, so the menu scrolls inside itself and the
             * arrow keys still reach «Sign out» (e2e/low-window.spec.ts).
             * The current one says so in its name and with a check mark.
             */}
            <DropdownMenuGroup>
              <DropdownMenuLabel>Switch workspace</DropdownMenuLabel>
              {WORKSPACES.map(function workspaceItem(option) {
                const current = option === workspace;
                return (
                  <DropdownMenuItem
                    key={option}
                    aria-label={current ? `${option} (current workspace)` : option}
                    onClick={function switchWorkspace() {
                      setWorkspace(option);
                    }}
                  >
                    {current ? (
                      <Check size={16} aria-hidden="true" />
                    ) : (
                      <span className="menu-icon-space" aria-hidden="true" />
                    )}
                    {option}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={onSignOut}>
              <LogOut size={16} aria-hidden="true" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
