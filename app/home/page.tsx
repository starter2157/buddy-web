import { redirect } from 'next/navigation';
import { MobileShell, SkyHeader } from '@/components/ui/Shell';
import { currentAdmin } from '@/lib/admin';
import { landingWithoutProfile } from '@/lib/admin-roster';
import { loadHomeView } from '@/lib/home';
import { serverNow } from '@/lib/phase';
import { loadProfile, loadSchedule } from '@/lib/profile';
import { createClient } from '@/lib/supabase/server';
import { BudderReveal } from './BudderReveal';
import { Reveal } from './Reveal';
import { NoBuddyNotice, Waiting } from './Waiting';

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/');

  const [profile, schedule, view] = await Promise.all([
    loadProfile(supabase, user.id),
    loadSchedule(supabase),
    loadHomeView(supabase),
  ]);
  // Someone with no profile has not joined the activity. A participant is
  // sent to register; a member of the team runs it rather than joining, so
  // they go to the admin page instead of being trapped in a form.
  if (!profile) redirect(landingWithoutProfile((await currentAdmin(supabase)) !== null));

  // `view.revealed` comes from the database, which is the only thing that can
  // confirm both that the time has come and that a run has been confirmed.
  const revealed = view.revealed;

  return (
    <MobileShell>
      <SkyHeader>
        {revealed ? (
          <a href="/profile" className="flex min-h-touch items-center px-1 text-[14px]">
            โปรไฟล์ของฉัน
          </a>
        ) : (
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="flex min-h-touch items-center px-1 text-[14px] text-link hover:text-link-hover"
            >
              ออกจากระบบ
            </button>
          </form>
        )}
      </SkyHeader>

      {revealed && view.buddy && view.budder ? (
        // After budder_reveal_at. Before it the database returns no budder, so
        // this branch cannot be reached early, and the page below stays exactly
        // as it has been since the buddy reveal.
        <BudderReveal
          buddy={view.buddy}
          budder={view.budder}
          hint1={view.hint1}
          hint2={view.hint2}
          seen={view.budderSeen}
        />
      ) : revealed && view.buddy ? (
        <Reveal view={{ ...view, buddy: view.buddy }} />
      ) : revealed ? (
        <NoBuddyNotice profile={profile} />
      ) : (
        <Waiting profile={profile} revealAt={schedule.revealAt} serverNow={serverNow()} />
      )}
    </MobileShell>
  );
}
