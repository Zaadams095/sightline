import { AccountSection } from '@/auth/account-section';
import { Screen } from '@/components/ui/primitives';

/** Settings → Account: the signed-in email, Sign out and Delete account. */
export default function AccountScreen() {
  return (
    <Screen>
      <AccountSection />
    </Screen>
  );
}
