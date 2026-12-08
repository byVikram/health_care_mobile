# Welcome screen (after registering)

A NEW account sees one screen right after its OTP is verified, from the "Welcome" design: **6.1 Patient**, **6.2 Doctor**, **6.3 Healthcare provider** (home-care / ancillary). It is shown once, on registration only: a later login goes straight to the tabs.

**Hand-off.** `RegisterPage` → `OtpForm.onVerify` → `resetNavigation(ROUTES.STACK.WELCOME)` (still inside the `setTimeout(…, 0)`: the OTP success sets the token and `AppNavigator` swaps the auth stack for the signed-in stack, so the reset has to wait for that). Both ways out use `navigation.reset`, so back never returns to Welcome (the route also has `gestureEnabled: false`):

- **Set up my profile** → `Tabs → Profile`, where the details are filled in.
- **Skip for now** (patient only) → `Tabs` on its default tab. A doctor or provider has no skip: neither can take bookings or requests without a profile.

**What it draws** (`features/onboarding/WelcomePage.tsx`; all the words are in `welcomeContent.ts`, a pure function of the role and name): the auth hero with the greeting and "Your account is ready.", then "Set up your profile", a line of intro, the three steps and a "Takes about N minutes" line.

| Role | Greeting | Steps | Duration | Skip |
|---|---|---|---|---|
| `patient` | Welcome, {first}! | Personal details, Health details, Family members | about 2 minutes · you can do it later | yes |
| `doctor` | Welcome, Dr. {first}! (a leading "Dr." in the name is dropped first) | Personal details, Professional details, Clinics & hours | about 5 minutes | no |
| `ancillary` (and the older `nurse`) | Welcome, {first}! | Personal details, Work & documents, Availability | about 5 minutes | no |
| any other role (radiology) | Welcome, {first}! | none (no design yet): the intro and the button only | none | no |

The steps are information only (no chevron, nothing to tap); the Profile tab is where each is actually filled in.

Everything is a shared component: `AuthHero` (the auth screens' hero, from `features/auth/components/AuthKit`), `AppSection`, `AppSoftCard` with `AppNavRow`s (`trailing={false}`, no `onPress`), `AppTag` for the duration line, `AppButton size="lg"` and `AppTextLink` in an `AppFooterBar`.

**Old screen.** `WelcomeDoctorPage` (route `DOCTOR_WELCOME`) is no longer reached by anything and is superseded by this one; it can be removed together with its route.

Not run on a device: `npx tsc --noEmit`, ESLint and Prettier only. The icon names are `MaterialCommunityIcons` and are checked by the types.
