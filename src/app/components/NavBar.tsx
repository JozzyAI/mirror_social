import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";

export default async function NavBar() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  return (
    <nav>
      <span>{user.email}</span>
      <form action={signOut}>
        <button type="submit">Sign Out</button>
      </form>
    </nav>
  );
}
