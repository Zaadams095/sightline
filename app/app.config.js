// app.json is the source of truth; this only adds what can't be static there.
//
// Android push (FCM) needs the Firebase project's google-services.json. It's set only when
// it exists, so builds without it (the GitHub compile check, a fresh checkout) still work,
// just without push on Android. Where it comes from, in order:
//  1. GOOGLE_SERVICES_JSON: an EAS "file" environment variable (EAS gives the file's path),
//     which keeps it out of git (see docs/ANDROID.md);
//  2. app/google-services.json on this computer (git-ignored), for local builds.
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  // Sign-in is required, so a build without the Clerk key would open to a dead end. Stop the EAS
  // build here instead of spending a build on it. (The GitHub compile checks don't set EAS_BUILD.)
  if (process.env.EAS_BUILD && !process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    throw new Error('EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY is not set for this EAS environment. Add it in EAS (expo.dev → Environment variables) before building.');
  }
  const fromEnv = process.env.GOOGLE_SERVICES_JSON;
  const local = path.join(__dirname, 'google-services.json');
  const googleServicesFile = fromEnv && fs.existsSync(fromEnv) ? fromEnv : fs.existsSync(local) ? './google-services.json' : undefined;
  if (!googleServicesFile) return config;
  return { ...config, android: { ...config.android, googleServicesFile } };
};
