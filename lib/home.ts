import type { SupabaseClient } from '@supabase/supabase-js';
import type { Faculty } from './faculty';
import type { Prefix } from './prefix';

/**
 * The reveal payload, as it reaches the page and its props.
 *
 * Until the budder reveal there is no budder field beyond the two hints: the
 * database function does not even run the query that would find one (see the
 * budder-reveal migration). mapHomeView copies named fields rather than
 * spreading the row, so a column added to the function later cannot silently
 * flow through to the client, and it maps the budder only when the database
 * itself says the reveal has happened.
 */
export interface RevealedBuddy {
  nickname: string;
  prefix: Prefix;
  firstName: string;
  lastName: string;
  faculty: Faculty;
  year: number;
  instagram: string | null;
  message: string;
}

/** The person who looks after the participant — known only after the budder reveal. */
export interface RevealedBudder {
  nickname: string;
  prefix: Prefix;
  firstName: string;
  lastName: string;
  faculty: Faculty;
  year: number;
  instagram: string | null;
}

export interface HomeView {
  revealed: boolean;
  /** False when the participant was not part of the confirmed run. */
  hasBuddy: boolean;
  buddy: RevealedBuddy | null;
  /** Written by the participant's budder, who stays anonymous. */
  hint1: string | null;
  /** Null until hint2At has passed — the database withholds the text itself. */
  hint2: string | null;
  hint2At: Date | null;
  /** Null until budder_reveal_at has passed on the database clock. */
  budder: RevealedBudder | null;
  /** Whether the participant has already tapped to reveal their budder. */
  budderSeen: boolean;
  budderRevealAt: Date | null;
}

export interface HomeViewRow {
  revealed: boolean;
  has_buddy: boolean;
  buddy_nickname: string | null;
  buddy_prefix: Prefix | null;
  buddy_first_name: string | null;
  buddy_last_name: string | null;
  buddy_faculty: Faculty | null;
  buddy_year: number | null;
  buddy_instagram: string | null;
  buddy_message: string | null;
  budder_hint_1: string | null;
  budder_hint_2: string | null;
  hint2_at: string | null;
  budder_revealed: boolean;
  budder_seen: boolean;
  budder_nickname: string | null;
  budder_prefix: Prefix | null;
  budder_first_name: string | null;
  budder_last_name: string | null;
  budder_faculty: Faculty | null;
  budder_year: number | null;
  budder_instagram: string | null;
  budder_reveal_at: string | null;
}

const NOTHING_YET: HomeView = {
  revealed: false,
  hasBuddy: false,
  buddy: null,
  hint1: null,
  hint2: null,
  hint2At: null,
  budder: null,
  budderSeen: false,
  budderRevealAt: null,
};

/** Pure: turns the database row into the shape the page renders. */
export function mapHomeView(row: HomeViewRow | null | undefined): HomeView {
  if (!row || !row.revealed) {
    return {
      ...NOTHING_YET,
      hint2At: row?.hint2_at ? new Date(row.hint2_at) : null,
      budderRevealAt: row?.budder_reveal_at ? new Date(row.budder_reveal_at) : null,
    };
  }

  const hasBuddy = row.has_buddy && row.buddy_nickname !== null;
  const budderKnown = row.budder_revealed === true && row.budder_nickname !== null;

  return {
    revealed: true,
    hasBuddy,
    buddy: hasBuddy
      ? {
          nickname: row.buddy_nickname!,
          prefix: row.buddy_prefix!,
          firstName: row.buddy_first_name!,
          lastName: row.buddy_last_name!,
          faculty: row.buddy_faculty!,
          year: row.buddy_year!,
          instagram: row.buddy_instagram,
          message: row.buddy_message ?? '',
        }
      : null,
    hint1: row.budder_hint_1,
    hint2: row.budder_hint_2,
    hint2At: row.hint2_at ? new Date(row.hint2_at) : null,
    budder: budderKnown
      ? {
          nickname: row.budder_nickname!,
          prefix: row.budder_prefix!,
          firstName: row.budder_first_name!,
          lastName: row.budder_last_name!,
          faculty: row.budder_faculty!,
          year: row.budder_year!,
          instagram: row.budder_instagram,
        }
      : null,
    budderSeen: budderKnown && row.budder_seen === true,
    budderRevealAt: row.budder_reveal_at ? new Date(row.budder_reveal_at) : null,
  };
}

/**
 * Calls the security-definer function that is the only route from a
 * participant's session to reveal data. The assignments table itself is
 * unreachable from the browser roles.
 */
export async function loadHomeView(supabase: SupabaseClient): Promise<HomeView> {
  const { data, error } = await supabase.rpc('get_home_view');
  if (error) throw new Error(`Could not load the reveal: ${error.message}`);

  const rows = (data ?? []) as HomeViewRow[];
  return mapHomeView(rows[0]);
}

export function instagramUrl(handle: string): string {
  return `https://instagram.com/${handle}`;
}
